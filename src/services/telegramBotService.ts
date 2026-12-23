import fs from 'node:fs';
import path from 'node:path';
import type {
  TelegramDailyTip,
  TelegramUserProfile,
} from '../types/telegramTypes.js';
import { TELEGRAM_TIP_CATEGORY_LABELS } from '../types/telegramTypes.js';
import {
  appendDeliveryLog,
  getTelegramUser,
  markUserBotBlocked,
  markUserMessageSent,
  pickPersonalizedTip,
  updateTelegramUserPreferences,
  upsertTelegramUser,
} from './telegramDb.js';

export function getTelegramBotToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
}

export function getTelegramBotUsername(): string {
  return (process.env.TELEGRAM_BOT_USERNAME?.trim() || 'SimeonfitnessappBot').replace(/^@/, '');
}

function normalizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.hostname === 'www.google.com' || parsed.hostname === 'google.com') &&
      parsed.pathname === '/url'
    ) {
      const target = parsed.searchParams.get('q') || parsed.searchParams.get('url');
      if (target) {
        return normalizeHttpsUrl(target);
      }
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return trimmed.replace(/\/+$/, '');
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function getTelegramMiniAppUrl(): string {
  const envMiniApp = normalizeHttpsUrl(process.env.TELEGRAM_MINI_APP_URL || '');
  const envAppUrl = normalizeHttpsUrl(process.env.APP_URL || '');
  if (envMiniApp && !/^https?:\/\/(www\.)?t\.me\//i.test(envMiniApp)) {
    return envMiniApp;
  }
  return envAppUrl || envMiniApp;
}

export function escapeTelegramHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatUserDisplayName(user: TelegramUserProfile): string {
  return [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || 'Athlete';
}

export function isSubscriptionExpired(user: TelegramUserProfile): boolean {
  if (user.subscriptionStatus === 'expired') return true;
  if (user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt).getTime() < Date.now()) {
    return true;
  }
  return false;
}

function getLocalPublicAssetPath(mediaUrl: string): string | null {
  if (!mediaUrl.startsWith('/')) return null;
  const publicRoot = path.resolve(process.cwd(), 'public');
  const candidate = path.resolve(publicRoot, `.${mediaUrl}`);
  if (!candidate.startsWith(publicRoot + path.sep)) {
    return null;
  }
  return fs.existsSync(candidate) ? candidate : null;
}

function guessMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.gif') return 'image/gif';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

interface BotApiResult {
  ok: boolean;
  status: number;
  description?: string;
  retryAfterSec?: number;
  result?: unknown;
  blocked?: boolean;
  notStarted?: boolean;
}

async function callTelegramApiJson(
  method: string,
  payload: Record<string, unknown>,
  attempt = 0
): Promise<BotApiResult> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, status: 503, description: 'TELEGRAM_BOT_TOKEN is not configured.' };
  }

  const endpoint = `https://api.telegram.org/bot${token}/${method}`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
      result?: unknown;
    };

    if (res.ok && data.ok) {
      return { ok: true, status: res.status, result: data.result };
    }

    const code = data.error_code || res.status;
    const desc = data.description || `HTTP ${res.status}`;
    const retryAfterSec = data.parameters?.retry_after;

    if (code === 429 && retryAfterSec && attempt < 2) {
      const delayMs = Math.min(retryAfterSec, 15) * 1000;
      await new Promise((r) => setTimeout(r, delayMs));
      return callTelegramApiJson(method, payload, attempt + 1);
    }

    const lowerDesc = desc.toLowerCase();
    const blocked = code === 403 && (lowerDesc.includes('blocked') || lowerDesc.includes('deactivated'));
    const notStarted =
      code === 403 && lowerDesc.includes('can\'t initiate conversation') ||
      (code === 400 && lowerDesc.includes('chat not found'));

    return {
      ok: false,
      status: code,
      description: desc,
      retryAfterSec,
      blocked,
      notStarted,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      description: err instanceof Error ? err.message : 'Network error calling Telegram API.',
    };
  }
}

async function callTelegramMediaUpload(
  method: 'sendAnimation' | 'sendVideo' | 'sendPhoto',
  fieldName: 'animation' | 'video' | 'photo',
  chatId: string,
  mediaUrl: string,
  captionHtml: string,
  replyMarkup?: Record<string, unknown>,
  attempt = 0
): Promise<BotApiResult> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, status: 503, description: 'TELEGRAM_BOT_TOKEN is not configured.' };
  }

  const endpoint = `https://api.telegram.org/bot${token}/${method}`;
  const localPath = getLocalPublicAssetPath(mediaUrl);

  try {
    let res: Response;
    if (localPath) {
      const buffer = await fs.promises.readFile(localPath);
      const form = new FormData();
      form.append('chat_id', chatId);
      form.append('caption', captionHtml.slice(0, 1024));
      form.append('parse_mode', 'HTML');
      if (replyMarkup) {
        form.append('reply_markup', JSON.stringify(replyMarkup));
      }
      const blob = new Blob([buffer], { type: guessMimeType(localPath) });
      form.append(fieldName, blob, path.basename(localPath));
      res = await fetch(endpoint, { method: 'POST', body: form });
    } else if (/^https:\/\//i.test(mediaUrl)) {
      const payload: Record<string, unknown> = {
        chat_id: chatId,
        [fieldName]: mediaUrl,
        caption: captionHtml.slice(0, 1024),
        parse_mode: 'HTML',
      };
      if (replyMarkup) payload.reply_markup = replyMarkup;
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } else {
      return callTelegramApiJson('sendMessage', {
        chat_id: chatId,
        text: captionHtml.slice(0, 4096),
        parse_mode: 'HTML',
        reply_markup: replyMarkup,
      });
    }

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error_code?: number;
      description?: string;
      parameters?: { retry_after?: number };
      result?: unknown;
    };

    if (res.ok && data.ok) {
      return { ok: true, status: res.status, result: data.result };
    }

    const code = data.error_code || res.status;
    const desc = data.description || `HTTP ${res.status}`;
    const retryAfterSec = data.parameters?.retry_after;

    if (code === 429 && retryAfterSec && attempt < 2) {
      await new Promise((r) => setTimeout(r, Math.min(retryAfterSec, 15) * 1000));
      return callTelegramMediaUpload(
        method,
        fieldName,
        chatId,
        mediaUrl,
        captionHtml,
        replyMarkup,
        attempt + 1
      );
    }

    const lowerDesc = desc.toLowerCase();
    const blocked = code === 403 && (lowerDesc.includes('blocked') || lowerDesc.includes('deactivated'));
    const notStarted =
      (code === 403 && lowerDesc.includes("can't initiate conversation")) ||
      (code === 400 && lowerDesc.includes('chat not found'));

    return { ok: false, status: code, description: desc, retryAfterSec, blocked, notStarted };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      description: err instanceof Error ? err.message : 'Network error sending Telegram media.',
    };
  }
}

export async function getBotInfo(): Promise<BotApiResult> {
  return callTelegramApiJson('getMe', {});
}

export async function getWebhookInfo(): Promise<BotApiResult> {
  return callTelegramApiJson('getWebhookInfo', {});
}

export async function setTelegramWebhook(url: string, secretToken?: string): Promise<BotApiResult> {
  if (!/^https:\/\//i.test(url)) {
    return { ok: false, status: 400, description: 'Webhook URL must use HTTPS.' };
  }
  const payload: Record<string, unknown> = {
    url,
    allowed_updates: ['message', 'callback_query'],
  };
  if (secretToken) payload.secret_token = secretToken;
  return callTelegramApiJson('setWebhook', payload);
}

function buildTipInlineKeyboard() {
  const miniAppUrl = getTelegramMiniAppUrl();
  const rows: Array<Array<Record<string, unknown>>> = [];
  if (miniAppUrl && /^https:\/\//i.test(miniAppUrl)) {
    rows.push([{ text: 'Open Simeon Fitness App', web_app: { url: miniAppUrl } }]);
  }
  rows.push([
    { text: 'Another Tip', callback_data: 'today_tip' },
    { text: 'Pause Tips', callback_data: 'pause_tips' },
  ]);
  return { inline_keyboard: rows };
}

function formatTipCaption(tip: TelegramDailyTip, user: TelegramUserProfile): string {
  const catLabel = TELEGRAM_TIP_CATEGORY_LABELS[tip.category] || 'Daily Fitness Tip';
  const durationLine = tip.durationLabel ? ` • <i>${escapeTelegramHtml(tip.durationLabel)}</i>` : '';
  return [
    `<b>💪 Simeon Fitness — ${escapeTelegramHtml(catLabel)}</b>`,
    ``,
    `<b>${escapeTelegramHtml(tip.title)}</b>${durationLine}`,
    ``,
    `Hey ${escapeTelegramHtml(user.firstName)}, ${escapeTelegramHtml(tip.message)}`,
    ``,
    `<b>Coach Simeon Cue:</b> ${escapeTelegramHtml(tip.coachingCue)}`,
    ``,
    `<i>Use /pause anytime to pause daily tips or /resume to restart.</i>`,
  ].join('\n');
}

export async function sendTipToUser(
  user: TelegramUserProfile,
  tip: TelegramDailyTip,
  opts: {
    kind: 'daily_tip' | 'test_tip' | 'bot_reply';
    localDate?: string;
    ignorePause?: boolean;
  }
): Promise<{ ok: boolean; status: string; error?: string }> {
  const displayName = formatUserDisplayName(user);

  if (!user.botStarted) {
    appendDeliveryLog({
      telegramId: user.telegramId,
      userDisplayName: displayName,
      username: user.username,
      kind: opts.kind,
      refId: tip.id,
      title: tip.title,
      status: 'skipped_not_started',
      errorMessage: 'User has not started @SimeonfitnessappBot yet.',
    });
    return { ok: false, status: 'skipped_not_started', error: 'Please start the bot in Telegram first.' };
  }

  if (user.botBlocked) {
    appendDeliveryLog({
      telegramId: user.telegramId,
      userDisplayName: displayName,
      username: user.username,
      kind: opts.kind,
      refId: tip.id,
      title: tip.title,
      status: 'blocked',
      errorMessage: 'Bot is blocked by user.',
    });
    return { ok: false, status: 'blocked', error: 'Bot is blocked by this user.' };
  }

  if (!opts.ignorePause && isSubscriptionExpired(user)) {
    appendDeliveryLog({
      telegramId: user.telegramId,
      userDisplayName: displayName,
      username: user.username,
      kind: opts.kind,
      refId: tip.id,
      title: tip.title,
      status: 'skipped_expired',
      errorMessage: 'Subscription expired.',
    });
    return { ok: false, status: 'skipped_expired', error: 'Subscription has expired.' };
  }

  const captionHtml = formatTipCaption(tip, user);
  const replyMarkup = buildTipInlineKeyboard();

  let result: BotApiResult;
  if (tip.mediaType === 'video') {
    result = await callTelegramMediaUpload(
      'sendVideo',
      'video',
      user.telegramId,
      tip.mediaUrl,
      captionHtml,
      replyMarkup
    );
  } else if (tip.mediaType === 'image') {
    result = await callTelegramMediaUpload(
      'sendPhoto',
      'photo',
      user.telegramId,
      tip.mediaUrl,
      captionHtml,
      replyMarkup
    );
  } else {
    result = await callTelegramMediaUpload(
      'sendAnimation',
      'animation',
      user.telegramId,
      tip.mediaUrl,
      captionHtml,
      replyMarkup
    );
  }

  if (result.ok) {
    markUserMessageSent(user.telegramId, { localDate: opts.localDate, tipId: tip.id });
    appendDeliveryLog({
      telegramId: user.telegramId,
      userDisplayName: displayName,
      username: user.username,
      kind: opts.kind,
      refId: tip.id,
      title: tip.title,
      status: 'delivered',
      httpStatus: result.status,
    });
    return { ok: true, status: 'delivered' };
  }

  if (result.blocked) {
    markUserBotBlocked(user.telegramId);
  }

  const logStatus = result.blocked
    ? 'blocked'
    : result.status === 429
      ? 'rate_limited'
      : 'failed';

  appendDeliveryLog({
    telegramId: user.telegramId,
    userDisplayName: displayName,
    username: user.username,
    kind: opts.kind,
    refId: tip.id,
    title: tip.title,
    status: logStatus,
    httpStatus: result.status,
    errorMessage: result.description,
    retryAfterSec: result.retryAfterSec,
  });

  return { ok: false, status: logStatus, error: result.description };
}

export async function sendAnnouncementToUsers(
  users: TelegramUserProfile[],
  announcement: {
    id: string;
    title: string;
    message: string;
    mediaUrl?: string;
    mediaType?: 'gif' | 'video' | 'image';
  }
): Promise<{ recipientCount: number; deliveredCount: number; failedCount: number }> {
  let deliveredCount = 0;
  let failedCount = 0;

  const captionHtml = [
    `<b>📢 ${escapeTelegramHtml(announcement.title)}</b>`,
    ``,
    escapeTelegramHtml(announcement.message),
    ``,
    `<i>— Coach Simeon &amp; Simeon Fitness Team</i>`,
  ].join('\n');

  const miniAppUrl = getTelegramMiniAppUrl();
  const replyMarkup =
    miniAppUrl && /^https:\/\//i.test(miniAppUrl)
      ? { inline_keyboard: [[{ text: 'Open Simeon Fitness App', web_app: { url: miniAppUrl } }]] }
      : undefined;

  for (const user of users) {
    const displayName = formatUserDisplayName(user);
    if (!user.botStarted || user.botBlocked) {
      failedCount += 1;
      appendDeliveryLog({
        telegramId: user.telegramId,
        userDisplayName: displayName,
        username: user.username,
        kind: 'announcement',
        refId: announcement.id,
        title: announcement.title,
        status: user.botBlocked ? 'blocked' : 'skipped_not_started',
      });
      continue;
    }

    let res: BotApiResult;
    if (announcement.mediaUrl) {
      const mType = announcement.mediaType || 'gif';
      if (mType === 'video') {
        res = await callTelegramMediaUpload(
          'sendVideo',
          'video',
          user.telegramId,
          announcement.mediaUrl,
          captionHtml,
          replyMarkup
        );
      } else if (mType === 'image') {
        res = await callTelegramMediaUpload(
          'sendPhoto',
          'photo',
          user.telegramId,
          announcement.mediaUrl,
          captionHtml,
          replyMarkup
        );
      } else {
        res = await callTelegramMediaUpload(
          'sendAnimation',
          'animation',
          user.telegramId,
          announcement.mediaUrl,
          captionHtml,
          replyMarkup
        );
      }
    } else {
      res = await callTelegramApiJson('sendMessage', {
        chat_id: user.telegramId,
        text: captionHtml.slice(0, 4096),
        parse_mode: 'HTML',
        reply_markup: replyMarkup,
      });
    }

    if (res.ok) {
      deliveredCount += 1;
      markUserMessageSent(user.telegramId);
      appendDeliveryLog({
        telegramId: user.telegramId,
        userDisplayName: displayName,
        username: user.username,
        kind: 'announcement',
        refId: announcement.id,
        title: announcement.title,
        status: 'delivered',
        httpStatus: res.status,
      });
    } else {
      failedCount += 1;
      if (res.blocked) markUserBotBlocked(user.telegramId);
      appendDeliveryLog({
        telegramId: user.telegramId,
        userDisplayName: displayName,
        username: user.username,
        kind: 'announcement',
        refId: announcement.id,
        title: announcement.title,
        status: res.blocked ? 'blocked' : res.status === 429 ? 'rate_limited' : 'failed',
        httpStatus: res.status,
        errorMessage: res.description,
        retryAfterSec: res.retryAfterSec,
      });
    }

    // Pace outbound broadcasts at ~25 msgs/sec to respect Telegram rate limits.
    await new Promise((r) => setTimeout(r, 40));
  }

  return { recipientCount: users.length, deliveredCount, failedCount };
}

export async function handleTelegramWebhookUpdate(update: Record<string, unknown>): Promise<void> {
  const message = update.message as Record<string, unknown> | undefined;
  const callbackQuery = update.callback_query as Record<string, unknown> | undefined;

  if (callbackQuery) {
    const cbId = String(callbackQuery.id || '');
    const from = callbackQuery.from as Record<string, unknown> | undefined;
    const data = String(callbackQuery.data || '');
    if (cbId) {
      void callTelegramApiJson('answerCallbackQuery', { callback_query_id: cbId });
    }
    if (!from?.id) return;
    const user = upsertTelegramUser({
      telegramId: String(from.id),
      firstName: typeof from.first_name === 'string' ? from.first_name : 'Athlete',
      lastName: typeof from.last_name === 'string' ? from.last_name : undefined,
      username: typeof from.username === 'string' ? from.username : undefined,
      markBotStarted: true,
      authMethod: 'bot_start',
    });

    if (data === 'pause_tips') {
      updateTelegramUserPreferences(user.telegramId, { paused: true });
      await callTelegramApiJson('sendMessage', {
        chat_id: user.telegramId,
        text: 'Daily fitness tips are paused. Send /resume whenever you are ready to jump back in!',
      });
    } else if (data === 'resume_tips') {
      updateTelegramUserPreferences(user.telegramId, { optedIn: true, paused: false });
      await callTelegramApiJson('sendMessage', {
        chat_id: user.telegramId,
        text: 'Daily fitness tips are active again! Coach Simeon will message you at your scheduled time.',
      });
    } else if (data === 'today_tip') {
      const tip = pickPersonalizedTip(user, user.lastTipIdSent);
      if (tip) {
        await sendTipToUser(user, tip, { kind: 'bot_reply', ignorePause: true });
      }
    }
    return;
  }

  if (!message) return;
  const from = message.from as Record<string, unknown> | undefined;
  const chat = message.chat as Record<string, unknown> | undefined;
  if (!from?.id || !chat?.id) return;
  if (chat.type && chat.type !== 'private') return;

  const text = typeof message.text === 'string' ? message.text.trim() : '';
  const command = text.split(/\s+/)[0]?.toLowerCase().split('@')[0] || '';

  const user = upsertTelegramUser({
    telegramId: String(from.id),
    firstName: typeof from.first_name === 'string' ? from.first_name : 'Athlete',
    lastName: typeof from.last_name === 'string' ? from.last_name : undefined,
    username: typeof from.username === 'string' ? from.username : undefined,
    languageCode: typeof from.language_code === 'string' ? from.language_code : undefined,
    markBotStarted: true,
    authMethod: 'bot_start',
  });

  if (command === '/start') {
    const miniAppUrl = getTelegramMiniAppUrl();
    const welcome = [
      `<b>Welcome to Simeon Fitness, ${escapeTelegramHtml(user.firstName)}! 💪</b>`,
      ``,
      `Your Telegram account is now connected to <b>@${escapeTelegramHtml(getTelegramBotUsername())}</b>.`,
      `You can receive daily Coach Simeon workout routines, animated exercise demos, hydration reminders, nutrition guides, and motivation right here.`,
      ``,
      `<b>Commands:</b>`,
      `/tip — Get a personalized Coach Simeon tip now`,
      `/resume — Turn on daily automatic tips`,
      `/pause — Pause daily tips anytime`,
      `/stop — Unsubscribe from daily messages`,
      `/status — Check your schedule &amp; streak`,
    ].join('\n');

    const buttons: Array<Array<Record<string, unknown>>> = [];
    if (miniAppUrl && /^https:\/\//i.test(miniAppUrl)) {
      buttons.push([{ text: 'Open Simeon Fitness App', web_app: { url: miniAppUrl } }]);
    }
    buttons.push([
      { text: 'Enable Daily Tips', callback_data: 'resume_tips' },
      { text: 'Get Today’s Tip', callback_data: 'today_tip' },
    ]);

    await callTelegramApiJson('sendMessage', {
      chat_id: user.telegramId,
      text: welcome,
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: buttons },
    });
    return;
  }

  if (command === '/pause') {
    updateTelegramUserPreferences(user.telegramId, { paused: true });
    await callTelegramApiJson('sendMessage', {
      chat_id: user.telegramId,
      text: 'Your daily Simeon Fitness tips are paused. Send /resume whenever you want them back.',
    });
    return;
  }

  if (command === '/stop' || command === '/unsubscribe') {
    updateTelegramUserPreferences(user.telegramId, { optedIn: false, paused: true });
    await callTelegramApiJson('sendMessage', {
      chat_id: user.telegramId,
      text: 'You have been unsubscribed from daily Simeon Fitness messages. You can re-enable them anytime in the app or with /resume.',
    });
    return;
  }

  if (command === '/resume') {
    updateTelegramUserPreferences(user.telegramId, { optedIn: true, paused: false });
    await callTelegramApiJson('sendMessage', {
      chat_id: user.telegramId,
      text: `You’re back in, ${user.firstName}! Daily Coach Simeon tips are scheduled for ${user.preferences.notificationTime} (${user.preferences.timezone}).`,
    });
    return;
  }

  if (command === '/tip') {
    const tip = pickPersonalizedTip(user, user.lastTipIdSent);
    if (tip) {
      await sendTipToUser(user, tip, { kind: 'bot_reply', ignorePause: true });
    } else {
      await callTelegramApiJson('sendMessage', {
        chat_id: user.telegramId,
        text: 'No active tips available right now. Please check back shortly!',
      });
    }
    return;
  }

  if (command === '/status') {
    const latest = getTelegramUser(user.telegramId) || user;
    const stateLabel =
      latest.preferences.optedIn && !latest.preferences.paused
        ? 'Active'
        : latest.preferences.paused
          ? 'Paused'
          : 'Not opted in';
    await callTelegramApiJson('sendMessage', {
      chat_id: latest.telegramId,
      parse_mode: 'HTML',
      text: [
        `<b>Your Simeon Fitness Status</b>`,
        `Daily Tips: <b>${stateLabel}</b>`,
        `Schedule: <b>${escapeTelegramHtml(latest.preferences.notificationTime)}</b> (${escapeTelegramHtml(latest.preferences.timezone)})`,
        `Goal: <b>${escapeTelegramHtml(latest.preferences.fitnessGoal.replace(/_/g, ' '))}</b>`,
        `Level: <b>${escapeTelegramHtml(latest.preferences.experienceLevel)}</b>`,
        `Workouts Logged: <b>${latest.progress.completedWorkouts}</b> | Streak: <b>${latest.progress.streakDays}d</b>`,
      ].join('\n'),
    });
    return;
  }

  if (command === '/help') {
    await callTelegramApiJson('sendMessage', {
      chat_id: user.telegramId,
      text: 'Commands: /start, /tip, /resume, /pause, /stop, /status. Open the Simeon Fitness Mini App to customize your schedule and fitness goal.',
    });
  }
}
