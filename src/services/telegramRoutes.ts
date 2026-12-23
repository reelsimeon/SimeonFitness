import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import type {
  ExperienceLevel,
  FitnessGoal,
  TelegramTipCategory,
} from '../types/telegramTypes.js';
import {
  ALL_TIP_CATEGORIES,
  addUploadedDemo,
  adminUpdateTelegramUser,
  appendDeliveryLog,
  createAnnouncement,
  createTip,
  deleteTip,
  getAdminCredential,
  getDeliveryStats,
  getTelegramUser,
  getTipById,
  listAllDemoAssets,
  listAnnouncements,
  listDeliveryLogs,
  listTelegramUsers,
  listTips,
  markUserEmailSent,
  pickPersonalizedTip,
  setAdminCredentialOnce,
  updateAnnouncement,
  updateTelegramUserEmail,
  updateTelegramUserPreferences,
  updateTelegramUserProgress,
  updateTip,
  upsertTelegramUser,
} from './telegramDb.js';
import { isEmailConfigured, sendEmail } from './emailService.js';
import {
  type AuthenticatedRequest,
  hashPasscode,
  issueSessionToken,
  requireTelegramAdmin,
  requireTelegramUser,
  timingSafeStringEqual,
  validateTelegramWebAppInitData,
  validateTelegramWidgetData,
  verifyPasscodeHash,
} from './telegramAuth.js';
import {
  getTelegramBotToken,
  getTelegramBotUsername,
  getTelegramMiniAppUrl,
  getWebhookInfo,
  handleTelegramWebhookUpdate,
  isSubscriptionExpired,
  sendAnnouncementToUsers,
  sendTipToUser,
  setTelegramWebhook,
} from './telegramBotService.js';
import { isTelegramSchedulerRunning, runTelegramSchedulerTick } from './telegramScheduler.js';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'public', 'uploads', 'telegram-demos');
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_GOALS: FitnessGoal[] = [
  'fat_loss',
  'muscle_gain',
  'strength',
  'endurance',
  'mobility',
  'general_fitness',
];
const ALLOWED_LEVELS: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];

function detectMediaTypeFromMagicBytes(
  buffer: Buffer
): { mime: string; ext: string; mediaType: 'gif' | 'video' | 'image' } | null {
  if (buffer.length < 12) return null;

  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mime: 'image/gif', ext: '.gif', mediaType: 'gif' };
  }

  // PNG
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: '.png', mediaType: 'image' };
  }

  // JPEG
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg', mediaType: 'image' };
  }

  // WEBP (RIFF....WEBP)
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: '.webp', mediaType: 'image' };
  }

  // MP4 (....ftyp)
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mime: 'video/mp4', ext: '.mp4', mediaType: 'video' };
  }

  return null;
}

function isAdminConfigured(): boolean {
  const envPass = process.env.TELEGRAM_ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length >= 6) return true;
  return Boolean(getAdminCredential());
}

export function registerTelegramRoutes(app: Express): void {
  // Public status endpoint (never returns secrets)
  app.get('/api/telegram/status', (_req: Request, res: Response) => {
    const adminConfigured = isAdminConfigured();
    const sessionSecret = process.env.SESSION_SECRET?.trim() || '';
    res.json({
      configured: Boolean(getTelegramBotToken()),
      botUsername: getTelegramBotUsername(),
      miniAppUrl: getTelegramMiniAppUrl(),
      webhookConfigured: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
      adminConfigured,
      needsAdminSetup: !adminConfigured,
      schedulerRunning: isTelegramSchedulerRunning(),
      emailConfigured: isEmailConfigured(),
      sessionSecretConfigured: sessionSecret.length >= 16,
    });
  });

  // Mini App HMAC-SHA256 authentication
  app.post('/api/telegram/auth/webapp', (req: Request, res: Response) => {
    const initData = typeof req.body?.initData === 'string' ? req.body.initData : '';
    const result = validateTelegramWebAppInitData(initData, getTelegramBotToken());
    if (result.ok === false) {
      res.status(401).json({ error: result.error });
      return;
    }

    const user = upsertTelegramUser({
      telegramId: result.user.telegramId,
      firstName: result.user.firstName,
      lastName: result.user.lastName,
      username: result.user.username,
      photoUrl: result.user.photoUrl,
      languageCode: result.user.languageCode,
      authMethod: 'mini_app',
    });
    const sessionToken = issueSessionToken('user', user.telegramId);
    res.json({ sessionToken, user });
  });

  // Login Widget HMAC-SHA256 authentication
  app.post('/api/telegram/auth/widget', (req: Request, res: Response) => {
    const payload =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = validateTelegramWidgetData(payload, getTelegramBotToken());
    if (result.ok === false) {
      res.status(401).json({ error: result.error });
      return;
    }

    const user = upsertTelegramUser({
      telegramId: result.user.telegramId,
      firstName: result.user.firstName,
      lastName: result.user.lastName,
      username: result.user.username,
      photoUrl: result.user.photoUrl,
      authMethod: 'widget',
    });
    const sessionToken = issueSessionToken('user', user.telegramId);
    res.json({ sessionToken, user });
  });

  app.post('/api/telegram/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Authenticated user profile + personalized preview tip
  app.get('/api/telegram/me', requireTelegramUser, (req: AuthenticatedRequest, res: Response) => {
    const user = getTelegramUser(req.telegramSession!.sub);
    if (!user) {
      res.status(404).json({ error: 'Telegram profile not found.' });
      return;
    }
    const recommendedTip = pickPersonalizedTip(user);
    res.json({ user, recommendedTip });
  });

  app.patch(
    '/api/telegram/preferences',
    requireTelegramUser,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body || {};
      const patch: Record<string, unknown> = {};

      if (typeof body.optedIn === 'boolean') patch.optedIn = body.optedIn;
      if (typeof body.paused === 'boolean') patch.paused = body.paused;
      if (
        typeof body.notificationTime === 'string' &&
        /^\d{2}:\d{2}$/.test(body.notificationTime)
      ) {
        patch.notificationTime = body.notificationTime;
      }
      if (typeof body.timezone === 'string' && body.timezone.length <= 64) {
        try {
          Intl.DateTimeFormat(undefined, { timeZone: body.timezone });
          patch.timezone = body.timezone;
        } catch {
          res.status(400).json({ error: 'Invalid timezone identifier.' });
          return;
        }
      }
      if (typeof body.fitnessGoal === 'string' && ALLOWED_GOALS.includes(body.fitnessGoal as FitnessGoal)) {
        patch.fitnessGoal = body.fitnessGoal;
      }
      if (
        typeof body.experienceLevel === 'string' &&
        ALLOWED_LEVELS.includes(body.experienceLevel as ExperienceLevel)
      ) {
        patch.experienceLevel = body.experienceLevel;
      }
      if (Array.isArray(body.categories)) {
        const filtered = body.categories.filter((c: unknown): c is TelegramTipCategory =>
          typeof c === 'string' && ALL_TIP_CATEGORIES.includes(c as TelegramTipCategory)
        );
        patch.categories = filtered.length > 0 ? filtered : [...ALL_TIP_CATEGORIES];
      }

      const updated = updateTelegramUserPreferences(req.telegramSession!.sub, patch);
      if (!updated) {
        res.status(404).json({ error: 'Telegram profile not found.' });
        return;
      }
      const recommendedTip = pickPersonalizedTip(updated);
      res.json({ user: updated, recommendedTip });
    }
  );

  // Optional email opt-in for signed-in Telegram users so admin can send fitness tips by email too
  app.patch(
    '/api/telegram/email',
    requireTelegramUser,
    (req: AuthenticatedRequest, res: Response) => {
      const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const updated = updateTelegramUserEmail(req.telegramSession!.sub, rawEmail || null);
      if (!updated) {
        res.status(404).json({ error: 'Telegram profile not found.' });
        return;
      }
      res.json({ user: updated });
    }
  );

  app.post(
    '/api/telegram/progress',
    requireTelegramUser,
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body || {};
      const patch: Record<string, unknown> = {};
      if (typeof body.completedWorkouts === 'number' && Number.isFinite(body.completedWorkouts)) {
        patch.completedWorkouts = Math.max(0, Math.floor(body.completedWorkouts));
      }
      if (typeof body.streakDays === 'number' && Number.isFinite(body.streakDays)) {
        patch.streakDays = Math.max(0, Math.floor(body.streakDays));
      }
      if (typeof body.totalMinutes === 'number' && Number.isFinite(body.totalMinutes)) {
        patch.totalMinutes = Math.max(0, Math.floor(body.totalMinutes));
      }
      if (typeof body.hydrationGlasses === 'number' && Number.isFinite(body.hydrationGlasses)) {
        patch.hydrationGlasses = Math.max(0, Math.floor(body.hydrationGlasses));
      }
      if (typeof body.lastWorkoutTitle === 'string') {
        patch.lastWorkoutTitle = body.lastWorkoutTitle.slice(0, 120);
      }
      if (typeof body.lastWorkoutAt === 'string') {
        patch.lastWorkoutAt = body.lastWorkoutAt.slice(0, 64);
      }

      const updated = updateTelegramUserProgress(req.telegramSession!.sub, patch);
      if (!updated) {
        res.status(404).json({ error: 'Telegram profile not found.' });
        return;
      }
      res.json({ user: updated });
    }
  );

  app.post(
    '/api/telegram/send-test-tip',
    requireTelegramUser,
    async (req: AuthenticatedRequest, res: Response) => {
      const user = getTelegramUser(req.telegramSession!.sub);
      if (!user) {
        res.status(404).json({ error: 'Telegram profile not found.' });
        return;
      }
      const tip = pickPersonalizedTip(user);
      if (!tip) {
        res.status(404).json({ error: 'No active daily tips available yet.' });
        return;
      }
      const result = await sendTipToUser(user, tip, { kind: 'test_tip', ignorePause: true });
      if (!result.ok) {
        res.status(400).json({ error: result.error || 'Failed to send tip.', status: result.status });
        return;
      }
      res.json({ ok: true, status: result.status, tipTitle: tip.title });
    }
  );

  // Telegram Bot API Webhook endpoint (validated with X-Telegram-Bot-Api-Secret-Token)
  app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || '';
    if (!expectedSecret) {
      res.status(503).json({ error: 'TELEGRAM_WEBHOOK_SECRET is not configured.' });
      return;
    }
    const receivedSecret = String(req.headers['x-telegram-bot-api-secret-token'] || '');
    if (!receivedSecret || !timingSafeStringEqual(receivedSecret, expectedSecret)) {
      res.status(401).json({ error: 'Invalid webhook secret token.' });
      return;
    }

    // Respond promptly to Telegram while processing update asynchronously
    res.status(200).json({ ok: true });
    try {
      await handleTelegramWebhookUpdate(req.body || {});
    } catch (err) {
      console.error('[TelegramWebhook] Error handling update:', err);
    }
  });

  // ---- Admin Auth ----
  app.get('/api/telegram/admin/auth-state', (_req: Request, res: Response) => {
    const envPass = process.env.TELEGRAM_ADMIN_PASSCODE?.trim();
    const hasEnv = Boolean(envPass && envPass.length >= 6);
    const hasStored = Boolean(getAdminCredential());
    res.json({
      configured: hasEnv || hasStored,
      needsSetup: !hasEnv && !hasStored,
      source: hasEnv ? 'env' : hasStored ? 'local' : 'none',
    });
  });

  // First-run admin setup — atomically locks itself once saved
  app.post('/api/telegram/admin/setup', (req: Request, res: Response) => {
    const envPass = process.env.TELEGRAM_ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length >= 6) {
      res.status(409).json({ error: 'Admin passcode is already configured via environment variable.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8) {
      res.status(400).json({ error: 'Passcode must be at least 8 characters long.' });
      return;
    }
    const { salt, hash } = hashPasscode(passcode);
    const saved = setAdminCredentialOnce({
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });
    if (!saved) {
      res.status(409).json({ error: 'Admin passcode has already been initialized.' });
      return;
    }
    const token = issueSessionToken('admin', 'admin', 12 * 3600);
    res.json({ ok: true, adminToken: token });
  });

  app.post('/api/telegram/admin/login', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Enter your administrator passcode.' });
      return;
    }

    const envPass = process.env.TELEGRAM_ADMIN_PASSCODE?.trim();
    if (envPass && envPass.length >= 6) {
      if (!timingSafeStringEqual(passcode, envPass)) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }
      const token = issueSessionToken('admin', 'admin', 12 * 3600);
      res.json({ ok: true, adminToken: token });
      return;
    }

    const cred = getAdminCredential();
    if (!cred) {
      res.status(400).json({ error: 'Administrator passcode not set up yet.' });
      return;
    }
    if (!verifyPasscodeHash(passcode, cred.salt, cred.hash)) {
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }
    const token = issueSessionToken('admin', 'admin', 12 * 3600);
    res.json({ ok: true, adminToken: token });
  });

  // ---- Admin Protected Endpoints ----
  app.get('/api/telegram/admin/overview', requireTelegramAdmin, (_req: Request, res: Response) => {
    const sessionSecret = process.env.SESSION_SECRET?.trim() || '';
    res.json({
      stats: getDeliveryStats(),
      users: listTelegramUsers(),
      tips: listTips(),
      announcements: listAnnouncements(),
      deliveryLogs: listDeliveryLogs(100),
      demoAssets: listAllDemoAssets(),
      botUsername: getTelegramBotUsername(),
      miniAppUrl: getTelegramMiniAppUrl(),
      botConfigured: Boolean(getTelegramBotToken()),
      webhookSecretConfigured: Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim()),
      schedulerRunning: isTelegramSchedulerRunning(),
      emailConfigured: isEmailConfigured(),
      sessionSecretConfigured: sessionSecret.length >= 16,
    });
  });

  app.patch(
    '/api/telegram/admin/users/:telegramId',
    requireTelegramAdmin,
    (req: Request, res: Response) => {
      const telegramId = String(req.params.telegramId);
      const body = req.body || {};
      const allowedStatuses = ['free', 'active', 'expired', 'paused'];
      const updated = adminUpdateTelegramUser(telegramId, {
        subscriptionStatus:
          typeof body.subscriptionStatus === 'string' &&
          allowedStatuses.includes(body.subscriptionStatus)
            ? body.subscriptionStatus
            : undefined,
        subscriptionExpiresAt:
          body.subscriptionExpiresAt === null || typeof body.subscriptionExpiresAt === 'string'
            ? body.subscriptionExpiresAt
            : undefined,
        optedIn: typeof body.optedIn === 'boolean' ? body.optedIn : undefined,
        paused: typeof body.paused === 'boolean' ? body.paused : undefined,
        botBlocked: typeof body.botBlocked === 'boolean' ? body.botBlocked : undefined,
        adminNotes: typeof body.adminNotes === 'string' ? body.adminNotes.slice(0, 500) : undefined,
      });
      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ user: updated });
    }
  );

  app.post('/api/telegram/admin/tips', requireTelegramAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 900) : '';
    const coachingCue =
      typeof body.coachingCue === 'string' ? body.coachingCue.trim().slice(0, 300) : '';
    const category = ALL_TIP_CATEGORIES.includes(body.category as TelegramTipCategory)
      ? (body.category as TelegramTipCategory)
      : 'personalized_exercise';
    const mediaUrl =
      typeof body.mediaUrl === 'string' &&
      (body.mediaUrl.startsWith('/assets/') ||
        body.mediaUrl.startsWith('/uploads/') ||
        /^https:\/\//i.test(body.mediaUrl))
        ? body.mediaUrl
        : '/assets/gifs/morning_stretch.gif';
    const mediaType: 'gif' | 'video' | 'image' =
      body.mediaType === 'video' || body.mediaType === 'image' ? body.mediaType : 'gif';

    if (!title || !message) {
      res.status(400).json({ error: 'Tip title and message are required.' });
      return;
    }

    const scheduledFor =
      typeof body.scheduledFor === 'string' && body.scheduledFor.trim()
        ? body.scheduledFor.trim()
        : undefined;
    const status =
      scheduledFor && body.status !== 'draft'
        ? 'scheduled'
        : body.status === 'draft'
          ? 'draft'
          : 'active';

    const tip = createTip({
      title,
      category,
      message,
      coachingCue: coachingCue || 'Stay controlled, breathe steadily, and protect your form.',
      durationLabel: typeof body.durationLabel === 'string' ? body.durationLabel.slice(0, 40) : undefined,
      mediaUrl,
      mediaType,
      targetGoals: Array.isArray(body.targetGoals)
        ? body.targetGoals.filter((g: unknown): g is FitnessGoal =>
            ALLOWED_GOALS.includes(g as FitnessGoal)
          )
        : ['general_fitness'],
      targetLevels: Array.isArray(body.targetLevels)
        ? body.targetLevels.filter((l: unknown): l is ExperienceLevel =>
            ALLOWED_LEVELS.includes(l as ExperienceLevel)
          )
        : ['beginner', 'intermediate', 'advanced'],
      scheduledFor,
      status,
    });
    res.status(201).json({ tip });
  });

  app.put('/api/telegram/admin/tips/:id', requireTelegramAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id);
    const body = req.body || {};
    const patch: Record<string, unknown> = {};
    if (typeof body.title === 'string') patch.title = body.title.trim().slice(0, 120);
    if (typeof body.message === 'string') patch.message = body.message.trim().slice(0, 900);
    if (typeof body.coachingCue === 'string') patch.coachingCue = body.coachingCue.trim().slice(0, 300);
    if (typeof body.durationLabel === 'string') patch.durationLabel = body.durationLabel.slice(0, 40);
    if (ALL_TIP_CATEGORIES.includes(body.category as TelegramTipCategory)) patch.category = body.category;
    if (
      typeof body.mediaUrl === 'string' &&
      (body.mediaUrl.startsWith('/assets/') ||
        body.mediaUrl.startsWith('/uploads/') ||
        /^https:\/\//i.test(body.mediaUrl))
    ) {
      patch.mediaUrl = body.mediaUrl;
    }
    if (body.mediaType === 'gif' || body.mediaType === 'video' || body.mediaType === 'image') {
      patch.mediaType = body.mediaType;
    }
    if (typeof body.scheduledFor === 'string' || body.scheduledFor === null) {
      patch.scheduledFor = body.scheduledFor || undefined;
    }
    if (
      body.status === 'active' ||
      body.status === 'scheduled' ||
      body.status === 'sent' ||
      body.status === 'draft'
    ) {
      patch.status = body.status;
    }
    if (Array.isArray(body.targetGoals)) {
      patch.targetGoals = body.targetGoals.filter((g: unknown): g is FitnessGoal =>
        ALLOWED_GOALS.includes(g as FitnessGoal)
      );
    }
    if (Array.isArray(body.targetLevels)) {
      patch.targetLevels = body.targetLevels.filter((l: unknown): l is ExperienceLevel =>
        ALLOWED_LEVELS.includes(l as ExperienceLevel)
      );
    }
    const updated = updateTip(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Tip not found.' });
      return;
    }
    res.json({ tip: updated });
  });

  app.delete('/api/telegram/admin/tips/:id', requireTelegramAdmin, (req: Request, res: Response) => {
    const ok = deleteTip(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Tip not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Helper to send a formatted fitness tip email to a Telegram-registered user
  async function deliverTipEmailToUser(
    user: { telegramId: string; firstName: string; lastName?: string; username?: string; email?: string },
    tip: { id: string; title: string; message: string; coachingCue: string; durationLabel?: string }
  ): Promise<{ ok: boolean; simulated?: boolean; error?: string }> {
    if (!user.email) {
      return { ok: false, error: 'User has not added an email address.' };
    }
    const displayName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || 'Athlete';
    const esc = (s: string) =>
      String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const html = `
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;background:#ffffff;">
        <h2 style="margin:0 0 8px;color:#0f172a;">Simeon Fitness • Daily Tip</h2>
        <p style="margin:0 0 16px;color:#475569;font-size:14px;">Hey ${esc(displayName)}, here is your latest coaching tip from Coach Simeon:</p>
        <div style="background:#f8fafc;border-left:4px solid #ea580c;padding:16px;border-radius:10px;margin-bottom:16px;">
          <h3 style="margin:0 0 8px;color:#0f172a;">${esc(tip.title)}</h3>
          <p style="margin:0 0 10px;color:#334155;font-size:14px;line-height:1.55;">${esc(tip.message)}</p>
          <p style="margin:0;color:#047857;font-size:13px;"><strong>Coaching Cue:</strong> ${esc(tip.coachingCue)}${tip.durationLabel ? ` • <strong>Duration:</strong> ${esc(tip.durationLabel)}` : ''}</p>
        </div>
        <p style="margin:0;color:#64748b;font-size:12px;">Stay consistent &amp; keep moving! — Simeon Fitness</p>
      </div>
    `;
    const result = await sendEmail({
      to: user.email,
      subject: `Simeon Fitness Tip: ${tip.title}`,
      html,
    });
    appendDeliveryLog({
      telegramId: user.telegramId,
      userDisplayName: displayName,
      username: user.username,
      kind: 'email_tip',
      channel: 'email',
      refId: tip.id,
      title: `[Email] ${tip.title}`,
      status: result.success ? (result.simulated ? 'simulated' : 'delivered') : 'failed',
      errorMessage: result.error,
    });
    if (result.success && !result.simulated) {
      markUserEmailSent(user.telegramId);
    }
    return { ok: result.success, simulated: result.simulated, error: result.error };
  }

  // Admin: deliver a tip immediately to ONE specific Telegram signed-in user (Telegram, Email, or both)
  app.post(
    '/api/telegram/admin/users/:telegramId/send-tip',
    requireTelegramAdmin,
    async (req: Request, res: Response) => {
      const user = getTelegramUser(String(req.params.telegramId));
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      const channel: 'telegram' | 'email' | 'both' =
        req.body?.channel === 'email' || req.body?.channel === 'both' ? req.body.channel : 'telegram';
      const requestedTipId = typeof req.body?.tipId === 'string' ? req.body.tipId : '';
      const tip = (requestedTipId ? getTipById(requestedTipId) : null) || pickPersonalizedTip(user);
      if (!tip) {
        res.status(404).json({ error: 'No active daily tip available.' });
        return;
      }

      const out: {
        telegram?: { ok: boolean; status?: string; error?: string };
        email?: { ok: boolean; simulated?: boolean; error?: string };
        tipTitle: string;
      } = { tipTitle: tip.title };

      if (channel === 'telegram' || channel === 'both') {
        const tgRes = await sendTipToUser(user, tip, { kind: 'daily_tip', ignorePause: true });
        out.telegram = { ok: tgRes.ok, status: tgRes.status, error: tgRes.error };
      }
      if (channel === 'email' || channel === 'both') {
        out.email = await deliverTipEmailToUser(user, tip);
      }

      const anyOk = Boolean(out.telegram?.ok || out.email?.ok);
      res.status(anyOk ? 200 : 400).json({ ok: anyOk, ...out });
    }
  );

  app.post(
    '/api/telegram/admin/tips/:id/send-now',
    requireTelegramAdmin,
    async (req: Request, res: Response) => {
      const tip = getTipById(String(req.params.id));
      if (!tip) {
        res.status(404).json({ error: 'Tip not found.' });
        return;
      }
      const channel: 'telegram' | 'email' | 'both' =
        req.body?.channel === 'email' || req.body?.channel === 'both' ? req.body.channel : 'telegram';

      let deliveredCount = 0;
      let failedCount = 0;
      let emailSentCount = 0;
      let emailSimulatedCount = 0;
      let emailFailedCount = 0;
      let recipientCount = 0;

      const allUsers = listTelegramUsers();

      if (channel === 'telegram' || channel === 'both') {
        const tgTargets = allUsers.filter(
          (u) =>
            u.botStarted &&
            !u.botBlocked &&
            u.preferences.optedIn &&
            !u.preferences.paused &&
            !isSubscriptionExpired(u)
        );
        recipientCount += tgTargets.length;
        for (const user of tgTargets) {
          const result = await sendTipToUser(user, tip, { kind: 'daily_tip' });
          if (result.ok) deliveredCount += 1;
          else failedCount += 1;
          await new Promise((r) => setTimeout(r, 40));
        }
      }

      if (channel === 'email' || channel === 'both') {
        const emailTargets = allUsers.filter((u) => Boolean(u.email));
        if (channel === 'email') recipientCount = emailTargets.length;
        for (const user of emailTargets) {
          const emailRes = await deliverTipEmailToUser(user, tip);
          if (emailRes.ok && emailRes.simulated) emailSimulatedCount += 1;
          else if (emailRes.ok) emailSentCount += 1;
          else emailFailedCount += 1;
        }
      }

      updateTip(tip.id, { sentAt: new Date().toISOString() });
      res.json({
        ok: true,
        channel,
        recipientCount,
        deliveredCount,
        failedCount,
        emailSentCount,
        emailSimulatedCount,
        emailFailedCount,
      });
    }
  );

  // Secure validated media upload (GIF, PNG, JPG, WEBP, MP4 — magic-byte verified + path confined)
  app.post(
    '/api/telegram/admin/upload-demo',
    requireTelegramAdmin,
    async (req: Request, res: Response) => {
      const label =
        typeof req.body?.label === 'string' && req.body.label.trim()
          ? req.body.label.trim().slice(0, 100)
          : 'Uploaded Exercise Demo';
      const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';
      if (!dataBase64) {
        res.status(400).json({ error: 'Missing file data.' });
        return;
      }

      const stripped = dataBase64.includes(',') ? dataBase64.split(',').pop() || '' : dataBase64;
      let buffer: Buffer;
      try {
        buffer = Buffer.from(stripped, 'base64');
      } catch {
        res.status(400).json({ error: 'Invalid base64 payload.' });
        return;
      }

      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(400).json({ error: 'File must be between 1 byte and 10 MB.' });
        return;
      }

      const detected = detectMediaTypeFromMagicBytes(buffer);
      if (!detected) {
        res.status(400).json({
          error: 'Unsupported file format. Upload a valid GIF, PNG, JPG, WEBP, or MP4 file.',
        });
        return;
      }

      await fs.promises.mkdir(UPLOADS_ROOT, { recursive: true });
      const fileName = `demo_${crypto.randomUUID()}${detected.ext}`;
      const targetPath = path.resolve(UPLOADS_ROOT, fileName);
      if (!targetPath.startsWith(UPLOADS_ROOT + path.sep)) {
        res.status(400).json({ error: 'Invalid target upload path.' });
        return;
      }

      await fs.promises.writeFile(targetPath, buffer);
      const asset = addUploadedDemo({
        id: `upload_${crypto.randomUUID()}`,
        label,
        url: `/uploads/telegram-demos/${fileName}`,
        mediaType: detected.mediaType,
        source: 'uploaded',
        mimeType: detected.mime,
        sizeBytes: buffer.length,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ asset });
    }
  );

  app.post(
    '/api/telegram/admin/announcements',
    requireTelegramAdmin,
    async (req: Request, res: Response) => {
      const body = req.body || {};
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 900) : '';
      if (!title || !message) {
        res.status(400).json({ error: 'Announcement title and message are required.' });
        return;
      }

      const targetAudience: 'opted_in' | 'active_subscribers' | 'all_started' =
        body.targetAudience === 'active_subscribers' || body.targetAudience === 'all_started'
          ? body.targetAudience
          : 'opted_in';
      const scheduledFor =
        typeof body.scheduledFor === 'string' && body.scheduledFor.trim()
          ? body.scheduledFor.trim()
          : undefined;
      const mediaUrl =
        typeof body.mediaUrl === 'string' &&
        (body.mediaUrl.startsWith('/assets/') ||
          body.mediaUrl.startsWith('/uploads/') ||
          /^https:\/\//i.test(body.mediaUrl))
          ? body.mediaUrl
          : undefined;
      const mediaType: 'gif' | 'video' | 'image' | undefined = mediaUrl
        ? body.mediaType === 'video' || body.mediaType === 'image'
          ? body.mediaType
          : 'gif'
        : undefined;

      const isFutureSchedule =
        scheduledFor && new Date(scheduledFor).getTime() > Date.now() + 30_000;

      const announcement = createAnnouncement({
        title,
        message,
        mediaUrl,
        mediaType,
        scheduledFor,
        targetAudience,
        status: isFutureSchedule ? 'scheduled' : 'sent',
        recipientCount: 0,
        deliveredCount: 0,
        failedCount: 0,
      });

      if (isFutureSchedule) {
        res.status(201).json({ announcement });
        return;
      }

      const users = listTelegramUsers().filter((u) => {
        if (!u.botStarted || u.botBlocked) return false;
        if (targetAudience === 'all_started') return true;
        if (targetAudience === 'active_subscribers') {
          return u.subscriptionStatus === 'active' && !isSubscriptionExpired(u);
        }
        return u.preferences.optedIn && !u.preferences.paused && !isSubscriptionExpired(u);
      });

      const stats = await sendAnnouncementToUsers(users, announcement);
      const updated = updateAnnouncement(announcement.id, {
        status: stats.deliveredCount > 0 || users.length === 0 ? 'sent' : 'failed',
        sentAt: new Date().toISOString(),
        recipientCount: stats.recipientCount,
        deliveredCount: stats.deliveredCount,
        failedCount: stats.failedCount,
      });

      res.status(201).json({ announcement: updated || announcement, stats });
    }
  );

  app.post('/api/telegram/admin/webhook/set', requireTelegramAdmin, async (req: Request, res: Response) => {
    const baseUrl =
      typeof req.body?.baseUrl === 'string' && req.body.baseUrl.trim()
        ? req.body.baseUrl.trim().replace(/\/+$/, '')
        : getTelegramMiniAppUrl().replace(/\/+$/, '');
    if (!baseUrl || !/^https:\/\//i.test(baseUrl)) {
      res.status(400).json({ error: 'Provide a valid HTTPS base URL for your deployed app.' });
      return;
    }
    const webhookUrl = `${baseUrl}/api/telegram/webhook`;
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const result = await setTelegramWebhook(webhookUrl, secret);
    if (!result.ok) {
      res.status(result.status >= 400 && result.status < 600 ? result.status : 400).json({
        error: result.description || 'Failed to register webhook.',
      });
      return;
    }
    res.json({ ok: true, webhookUrl, secretApplied: Boolean(secret) });
  });

  app.get('/api/telegram/admin/webhook/info', requireTelegramAdmin, async (_req: Request, res: Response) => {
    const info = await getWebhookInfo();
    if (!info.ok) {
      res.status(400).json({ error: info.description || 'Could not fetch webhook info.' });
      return;
    }
    res.json({ ok: true, info: info.result });
  });

  app.post(
    '/api/telegram/admin/trigger-scheduler',
    requireTelegramAdmin,
    async (req: Request, res: Response) => {
      const forceAllOptedIn = Boolean(req.body?.forceAllOptedIn);
      const summary = await runTelegramSchedulerTick({ forceAllOptedIn });
      res.json({ ok: true, summary });
    }
  );
}
