import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Webhook,
  AlertTriangle,
  Droplets,
  BookOpen,
} from 'lucide-react';
import type {
  ExperienceLevel,
  FitnessGoal,
  SubscriptionStatus,
  TelegramAdminAnnouncement,
  TelegramDailyTip,
  TelegramDeliveryLog,
  TelegramDeliveryStats,
  TelegramDemoAsset,
  TelegramIntegrationStatus,
  TelegramTipCategory,
  TelegramUserProfile,
} from '../types/telegramTypes';
import {
  EXPERIENCE_LEVEL_LABELS,
  FITNESS_GOAL_LABELS,
  TELEGRAM_TIP_CATEGORY_LABELS,
} from '../types/telegramTypes';
import { TelegramSignInButton } from './TelegramSignInButton';
import {
  clearTelegramSession,
  fetchTelegramStatus,
  getAdminAuthHeaders,
  getTelegramAdminToken,
  getTelegramAuthHeaders,
  isSafeHttpsUrl,
  openTelegramBotLink,
  setTelegramAdminToken,
  setTelegramSession,
  subscribeTelegramUser,
} from '../utils/telegramWebApp';

const ALL_CATEGORIES = Object.keys(TELEGRAM_TIP_CATEGORY_LABELS) as TelegramTipCategory[];
const ALL_GOALS = Object.keys(FITNESS_GOAL_LABELS) as FitnessGoal[];
const ALL_LEVELS = Object.keys(EXPERIENCE_LEVEL_LABELS) as ExperienceLevel[];

const TIMEZONE_OPTIONS = [
  'Africa/Lagos',
  'Africa/Accra',
  'Africa/Johannesburg',
  'Africa/Nairobi',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'America/Toronto',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC',
];

interface AdminOverview {
  stats: TelegramDeliveryStats;
  users: TelegramUserProfile[];
  tips: TelegramDailyTip[];
  announcements: TelegramAdminAnnouncement[];
  deliveryLogs: TelegramDeliveryLog[];
  demoAssets: TelegramDemoAsset[];
  botUsername: string;
  miniAppUrl: string;
  botConfigured: boolean;
  webhookSecretConfigured: boolean;
  schedulerRunning: boolean;
  emailConfigured?: boolean;
  sessionSecretConfigured?: boolean;
}

interface TelegramIntegrationViewProps {
  onTelegramUserChange?: (user: TelegramUserProfile | null) => void;
  initialSubTab?: 'member' | 'admin';
}

const TelegramAvatar: React.FC<{ user: TelegramUserProfile; size?: 'sm' | 'lg' }> = ({
  user,
  size = 'lg',
}) => {
  const dim = size === 'lg' ? 'w-14 h-14 text-lg' : 'w-9 h-9 text-xs';
  const initials = `${user.firstName?.[0] || 'A'}${user.lastName?.[0] || ''}`.toUpperCase();
  if (isSafeHttpsUrl(user.photoUrl)) {
    return (
      <img
        src={user.photoUrl}
        alt={user.firstName}
        className={`${dim} rounded-2xl object-cover border border-sky-400/40 shrink-0`}
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <div
      className={`${dim} rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 flex items-center justify-center font-bold text-white shrink-0`}
    >
      {initials}
    </div>
  );
};

export const TelegramIntegrationView: React.FC<TelegramIntegrationViewProps> = ({
  onTelegramUserChange,
  initialSubTab = 'member',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'member' | 'admin'>(initialSubTab);

  useEffect(() => {
    setActiveSubTab(initialSubTab);
  }, [initialSubTab]);
  const [status, setStatus] = useState<TelegramIntegrationStatus | null>(null);
  const [user, setUser] = useState<TelegramUserProfile | null>(null);
  const [recommendedTip, setRecommendedTip] = useState<TelegramDailyTip | null>(null);
  const [memberNotice, setMemberNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [memberEmailInput, setMemberEmailInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  // Admin state
  const [adminToken, setAdminTokenState] = useState<string | null>(getTelegramAdminToken());
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminConfirmPasscode, setAdminConfirmPasscode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminSection, setAdminSection] = useState<
    'stats' | 'users' | 'tips' | 'announcements' | 'setup'
  >('stats');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [adminNotice, setAdminNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  // Tip editor state
  const [editingTipId, setEditingTipId] = useState<string | null>(null);
  const [tipTitle, setTipTitle] = useState('');
  const [tipCategory, setTipCategory] = useState<TelegramTipCategory>('morning_workout');
  const [tipMessage, setTipMessage] = useState('');
  const [tipCue, setTipCue] = useState('');
  const [tipDuration, setTipDuration] = useState('5 mins');
  const [tipMediaUrl, setTipMediaUrl] = useState('/assets/gifs/morning_stretch.gif');
  const [tipMediaType, setTipMediaType] = useState<'gif' | 'video' | 'image'>('gif');
  const [tipScheduledFor, setTipScheduledFor] = useState('');
  const [tipGoals, setTipGoals] = useState<FitnessGoal[]>(['general_fitness', 'fat_loss']);
  const [tipLevels, setTipLevels] = useState<ExperienceLevel[]>(['beginner', 'intermediate', 'advanced']);

  // Upload demo state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploading, setUploading] = useState(false);

  // Announcement state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annAudience, setAnnAudience] = useState<'opted_in' | 'active_subscribers' | 'all_started'>('opted_in');
  const [annScheduledFor, setAnnScheduledFor] = useState('');
  const [annMediaUrl, setAnnMediaUrl] = useState('');

  // Webhook state
  const [webhookBaseUrl, setWebhookBaseUrl] = useState('');
  const [webhookInfoText, setWebhookInfoText] = useState<string | null>(null);

  const botUsername = status?.botUsername || 'SimeonfitnessappBot';

  useEffect(() => {
    const unsub = subscribeTelegramUser((u) => {
      setUser(u);
      if (u?.email !== undefined) setMemberEmailInput(u.email || '');
      onTelegramUserChange?.(u);
    });
    return unsub;
  }, [onTelegramUserChange]);

  const loadStatusAndAuthState = useCallback(async () => {
    const [st, authStRes] = await Promise.all([
      fetchTelegramStatus(),
      fetch('/api/telegram/admin/auth-state').catch(() => null),
    ]);
    if (st) {
      setStatus(st);
      if (st.miniAppUrl && !webhookBaseUrl) setWebhookBaseUrl(st.miniAppUrl);
    }
    if (authStRes && authStRes.ok) {
      const authSt = await authStRes.json();
      setAdminNeedsSetup(Boolean(authSt.needsSetup));
    }
  }, [webhookBaseUrl]);

  useEffect(() => {
    void loadStatusAndAuthState();
  }, [loadStatusAndAuthState]);

  const loadMemberProfile = useCallback(async () => {
    const headers = getTelegramAuthHeaders();
    if (!headers.Authorization) return;
    try {
      const res = await fetch('/api/telegram/me', { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data.user) {
        setTelegramSession(headers.Authorization.slice(7), data.user);
      }
      if (data.recommendedTip) {
        setRecommendedTip(data.recommendedTip);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadMemberProfile();
    }
  }, [user?.telegramId, loadMemberProfile]);

  const loadAdminOverview = useCallback(async () => {
    const headers = getAdminAuthHeaders();
    if (!headers.Authorization) return;
    setAdminBusy(true);
    try {
      const res = await fetch('/api/telegram/admin/overview', { headers });
      if (res.status === 401) {
        setTelegramAdminToken(null);
        setAdminTokenState(null);
        setOverview(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverview;
      setOverview(data);
      if (data.miniAppUrl && !webhookBaseUrl) setWebhookBaseUrl(data.miniAppUrl);
    } finally {
      setAdminBusy(false);
    }
  }, [webhookBaseUrl]);

  useEffect(() => {
    if (activeSubTab === 'admin' && adminToken) {
      void loadAdminOverview();
    }
  }, [activeSubTab, adminToken, loadAdminOverview]);

  const handleSavePrefs = async (patch: Record<string, unknown>, successMsg?: string) => {
    setSavingPrefs(true);
    setMemberNotice(null);
    try {
      const res = await fetch('/api/telegram/preferences', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getTelegramAuthHeaders(),
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberNotice({ type: 'err', text: data.error || 'Could not save preferences.' });
        return;
      }
      const token = getTelegramAuthHeaders().Authorization?.slice(7) || null;
      if (data.user) setTelegramSession(token, data.user);
      if (data.recommendedTip) setRecommendedTip(data.recommendedTip);
      setMemberNotice({ type: 'ok', text: successMsg || 'Preferences saved.' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSendTestTip = async () => {
    setSendingTest(true);
    setMemberNotice(null);
    try {
      const res = await fetch('/api/telegram/send-test-tip', {
        method: 'POST',
        headers: { ...getTelegramAuthHeaders() },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberNotice({
          type: 'err',
          text: data.error || 'Start the bot in Telegram first before receiving tips.',
        });
        return;
      }
      setMemberNotice({
        type: 'ok',
        text: `Sent "${data.tipTitle}" with animated Coach Simeon demo to your Telegram chat!`,
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    if (adminPasscode.length < 8) {
      setAdminAuthError('Passcode must be at least 8 characters.');
      return;
    }
    if (adminPasscode !== adminConfirmPasscode) {
      setAdminAuthError('Passcodes do not match.');
      return;
    }
    setAdminAuthLoading(true);
    try {
      const res = await fetch('/api/telegram/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: adminPasscode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.adminToken) {
        setAdminAuthError(data.error || 'Setup failed.');
        return;
      }
      setTelegramAdminToken(data.adminToken);
      setAdminTokenState(data.adminToken);
      setAdminNeedsSetup(false);
      setAdminPasscode('');
      setAdminConfirmPasscode('');
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setAdminAuthLoading(true);
    try {
      const res = await fetch('/api/telegram/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: adminPasscode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.adminToken) {
        setAdminAuthError(data.error || 'Invalid passcode.');
        return;
      }
      setTelegramAdminToken(data.adminToken);
      setAdminTokenState(data.adminToken);
      setAdminPasscode('');
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleAdminUserPatch = async (telegramId: string, patch: Record<string, unknown>) => {
    setAdminNotice(null);
    const res = await fetch(`/api/telegram/admin/users/${encodeURIComponent(telegramId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(patch),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAdminNotice({ type: 'err', text: data.error || 'Could not update user.' });
      return;
    }
    setAdminNotice({ type: 'ok', text: 'User profile updated.' });
    await loadAdminOverview();
  };

  const resetTipForm = () => {
    setEditingTipId(null);
    setTipTitle('');
    setTipCategory('morning_workout');
    setTipMessage('');
    setTipCue('');
    setTipDuration('5 mins');
    setTipMediaUrl('/assets/gifs/morning_stretch.gif');
    setTipMediaType('gif');
    setTipScheduledFor('');
    setTipGoals(['general_fitness', 'fat_loss']);
    setTipLevels(['beginner', 'intermediate', 'advanced']);
  };

  const handleSaveTip = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminNotice(null);
    const payload = {
      title: tipTitle,
      category: tipCategory,
      message: tipMessage,
      coachingCue: tipCue,
      durationLabel: tipDuration,
      mediaUrl: tipMediaUrl,
      mediaType: tipMediaType,
      targetGoals: tipGoals,
      targetLevels: tipLevels,
      scheduledFor: tipScheduledFor ? new Date(tipScheduledFor).toISOString() : undefined,
      status: tipScheduledFor ? 'scheduled' : 'active',
    };
    const url = editingTipId
      ? `/api/telegram/admin/tips/${encodeURIComponent(editingTipId)}`
      : '/api/telegram/admin/tips';
    const res = await fetch(url, {
      method: editingTipId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAdminNotice({ type: 'err', text: data.error || 'Could not save tip.' });
      return;
    }
    setAdminNotice({
      type: 'ok',
      text: editingTipId ? 'Daily tip updated.' : 'Daily tip created.',
    });
    resetTipForm();
    await loadAdminOverview();
  };

  const handleDeleteTip = async (tipId: string) => {
    setAdminNotice(null);
    const res = await fetch(`/api/telegram/admin/tips/${encodeURIComponent(tipId)}`, {
      method: 'DELETE',
      headers: { ...getAdminAuthHeaders() },
    });
    if (res.ok) {
      setAdminNotice({ type: 'ok', text: 'Tip deleted.' });
      await loadAdminOverview();
    }
  };

  const handleSaveMemberEmail = async () => {
    setMemberNotice(null);
    setSavingEmail(true);
    try {
      const res = await fetch('/api/telegram/email', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...getTelegramAuthHeaders() },
        body: JSON.stringify({ email: memberEmailInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberNotice({ type: 'err', text: data.error || 'Could not save email.' });
        return;
      }
      if (data.user) setUser(data.user);
      setMemberNotice({
        type: 'ok',
        text: memberEmailInput.trim()
          ? 'Email saved! You can now receive Coach Simeon fitness tips by email too.'
          : 'Email removed from your Telegram profile.',
      });
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendUserTip = async (telegramId: string, channel: 'telegram' | 'email' | 'both') => {
    setAdminNotice(null);
    setAdminBusy(true);
    try {
      const res = await fetch(`/api/telegram/admin/users/${encodeURIComponent(telegramId)}/send-tip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ channel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reason = data.email?.error || data.telegram?.error || data.error || 'Failed to deliver tip.';
        setAdminNotice({ type: 'err', text: reason });
        return;
      }
      const parts: string[] = [];
      if (data.telegram) parts.push(data.telegram.ok ? 'Telegram delivered' : `Telegram: ${data.telegram.error}`);
      if (data.email) {
        parts.push(
          data.email.ok
            ? data.email.simulated
              ? 'Email queued (preview mode — add Gmail secrets for live inbox)'
              : 'Email sent'
            : `Email: ${data.email.error}`
        );
      }
      setAdminNotice({ type: 'ok', text: `${data.tipTitle}: ${parts.join(' • ')}` });
      await loadAdminOverview();
    } finally {
      setAdminBusy(false);
    }
  };

  const handleSendTipNow = async (tipId: string, channel: 'telegram' | 'email' | 'both' = 'telegram') => {
    setAdminNotice(null);
    setAdminBusy(true);
    try {
      const res = await fetch(`/api/telegram/admin/tips/${encodeURIComponent(tipId)}/send-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ channel }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminNotice({ type: 'err', text: data.error || 'Failed to send tip.' });
        return;
      }
      const parts: string[] = [];
      if (channel === 'telegram' || channel === 'both') {
        parts.push(`Telegram: ${data.deliveredCount}/${data.recipientCount} delivered (${data.failedCount} failed)`);
      }
      if (channel === 'email' || channel === 'both') {
        const simNote = data.emailSimulatedCount ? `, ${data.emailSimulatedCount} preview` : '';
        parts.push(`Email: ${data.emailSentCount} sent${simNote}, ${data.emailFailedCount} failed`);
      }
      setAdminNotice({ type: 'ok', text: parts.join(' • ') });
      await loadAdminOverview();
    } finally {
      setAdminBusy(false);
    }
  };

  const handleUploadDemo = async (file: File | null) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setAdminNotice({ type: 'err', text: 'File must be 10 MB or smaller.' });
      return;
    }
    setUploading(true);
    setAdminNotice(null);
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/telegram/admin/upload-demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          label: uploadLabel.trim() || file.name.replace(/\.[^.]+$/, ''),
          dataBase64,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.asset) {
        setAdminNotice({ type: 'err', text: data.error || 'Upload failed.' });
        return;
      }
      setTipMediaUrl(data.asset.url);
      setTipMediaType(data.asset.mediaType);
      setUploadLabel('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setAdminNotice({ type: 'ok', text: `Uploaded "${data.asset.label}" and selected it for this tip.` });
      await loadAdminOverview();
    } finally {
      setUploading(false);
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminNotice(null);
    setAdminBusy(true);
    try {
      const asset = overview?.demoAssets.find((a) => a.url === annMediaUrl);
      const res = await fetch('/api/telegram/admin/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({
          title: annTitle,
          message: annMessage,
          targetAudience: annAudience,
          scheduledFor: annScheduledFor ? new Date(annScheduledFor).toISOString() : undefined,
          mediaUrl: annMediaUrl || undefined,
          mediaType: asset?.mediaType,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminNotice({ type: 'err', text: data.error || 'Could not send announcement.' });
        return;
      }
      setAdminNotice({
        type: 'ok',
        text: annScheduledFor
          ? 'Announcement scheduled.'
          : `Sent to ${data.stats?.deliveredCount ?? 0}/${data.stats?.recipientCount ?? 0} users.`,
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnScheduledFor('');
      setAnnMediaUrl('');
      await loadAdminOverview();
    } finally {
      setAdminBusy(false);
    }
  };

  const handleSetWebhook = async () => {
    setAdminNotice(null);
    setWebhookInfoText(null);
    const res = await fetch('/api/telegram/admin/webhook/set', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
      body: JSON.stringify({ baseUrl: webhookBaseUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setAdminNotice({ type: 'err', text: data.error || 'Could not register webhook.' });
      return;
    }
    setAdminNotice({
      type: 'ok',
      text: `Webhook registered at ${data.webhookUrl}${data.secretApplied ? ' with secret verification.' : '.'}`,
    });
  };

  const handleCheckWebhook = async () => {
    const res = await fetch('/api/telegram/admin/webhook/info', {
      headers: { ...getAdminAuthHeaders() },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setWebhookInfoText(`Error: ${data.error || 'Could not load webhook status.'}`);
      return;
    }
    const info = data.info || {};
    setWebhookInfoText(
      `URL: ${info.url || '(not set)'} | Pending updates: ${info.pending_update_count ?? 0}${
        info.last_error_message ? ` | Last error: ${info.last_error_message}` : ''
      }`
    );
  };

  const handleTriggerScheduler = async (forceAllOptedIn: boolean) => {
    setAdminBusy(true);
    setAdminNotice(null);
    try {
      const res = await fetch('/api/telegram/admin/trigger-scheduler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ forceAllOptedIn }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAdminNotice({ type: 'err', text: data.error || 'Scheduler run failed.' });
        return;
      }
      const s = data.summary || {};
      setAdminNotice({
        type: 'ok',
        text: s.skipped
          ? `Skipped (${s.skipped}).`
          : `Scheduler run complete: ${s.dailyTipsSent || 0} daily tips, ${s.scheduledTipsSent || 0} scheduled tips, ${s.announcementsSent || 0} announcements.`,
      });
      await loadAdminOverview();
    } finally {
      setAdminBusy(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const list = overview?.users || [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.firstName.toLowerCase().includes(q) ||
        (u.lastName || '').toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        u.telegramId.includes(q)
    );
  }, [overview?.users, userSearch]);

  const toggleCategory = (cat: TelegramTipCategory) => {
    if (!user) return;
    const exists = user.preferences.categories.includes(cat);
    const next = exists
      ? user.preferences.categories.filter((c) => c !== cat)
      : [...user.preferences.categories, cat];
    if (next.length === 0) return;
    void handleSavePrefs({ categories: next }, 'Daily tip topics updated.');
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/70 border border-sky-500/25 p-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#229ED9]/20 border border-[#229ED9]/40 flex items-center justify-center shrink-0">
              <Send className="w-6 h-6 text-[#229ED9] -rotate-12" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white tracking-tight">
                Telegram Bot &amp; Mini App
              </h2>
              <p className="text-sm text-slate-300 mt-0.5">
                Sign in securely with Telegram and receive daily animated Coach Simeon tips from{' '}
                <span className="font-semibold text-sky-300">@{botUsername}</span>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openTelegramBotLink(botUsername, 'app')}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 px-4 py-2.5 text-sm font-semibold text-white transition cursor-pointer shrink-0"
          >
            <span>Open @{botUsername}</span>
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tab switch */}
        <div className="mt-5 grid grid-cols-2 gap-2 bg-slate-950/60 p-1.5 rounded-2xl border border-slate-800">
          <button
            type="button"
            onClick={() => setActiveSubTab('member')}
            className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSubTab === 'member'
                ? 'bg-gradient-to-r from-orange-500 to-emerald-500 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Profile &amp; Daily Tips</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('admin')}
            className={`min-h-[42px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              activeSubTab === 'admin'
                ? 'bg-gradient-to-r from-orange-500 to-emerald-500 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Admin Dashboard</span>
          </button>
        </div>
      </div>

      {/* MEMBER TAB */}
      {activeSubTab === 'member' && (
        <div className="space-y-5">
          {memberNotice && (
            <div
              className={`rounded-2xl px-4 py-3 text-sm border flex items-start gap-2 ${
                memberNotice.type === 'ok'
                  ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/35 text-rose-200'
              }`}
            >
              {memberNotice.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{memberNotice.text}</span>
            </div>
          )}

          {!user ? (
            <div className="rounded-3xl bg-slate-900 border border-slate-800 p-6 space-y-5">
              <div className="max-w-lg mx-auto text-center space-y-2">
                <h3 className="text-lg font-extrabold text-white">Connect Your Telegram Account</h3>
                <p className="text-sm text-slate-400">
                  Sync your workout streaks, fitness goals, and preferences automatically. Receive
                  daily morning routines, hydration reminders, nutrition ideas, and animated Coach
                  Simeon demos inside Telegram.
                </p>
              </div>
              <div className="max-w-sm mx-auto">
                <TelegramSignInButton onSuccess={() => void loadMemberProfile()} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-3.5 text-xs text-slate-300 space-y-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <p className="font-bold text-white">Secure Login</p>
                  <p>Cryptographically verified on the server. Zero passwords or login codes.</p>
                </div>
                <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-3.5 text-xs text-slate-300 space-y-1">
                  <Sparkles className="w-4 h-4 text-orange-400" />
                  <p className="font-bold text-white">Animated Coach Simeon</p>
                  <p>Every tip ships with a realistic, steady-form exercise demonstration.</p>
                </div>
                <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-3.5 text-xs text-slate-300 space-y-1">
                  <Clock className="w-4 h-4 text-sky-400" />
                  <p className="font-bold text-white">Your Time &amp; Control</p>
                  <p>Pick your timezone, daily time, goal, and pause or stop anytime.</p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Profile Card */}
              <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TelegramAvatar user={user} size="lg" />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-extrabold text-white">
                          {[user.firstName, user.lastName].filter(Boolean).join(' ')}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          {user.subscriptionStatus}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {user.username ? `@${user.username}` : 'Telegram Member'} • ID:{' '}
                        {user.telegramId}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => clearTelegramSession()}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>

                {/* Synced progress metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Activity className="w-3.5 h-3.5 text-orange-400" />
                      Workouts
                    </div>
                    <p className="text-xl font-black text-white mt-1">
                      {user.progress.completedWorkouts}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      Streak
                    </div>
                    <p className="text-xl font-black text-white mt-1">
                      {user.progress.streakDays}d
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Droplets className="w-3.5 h-3.5 text-sky-400" />
                      Hydration
                    </div>
                    <p className="text-xl font-black text-white mt-1">
                      {user.progress.hydrationGlasses}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <Send className="w-3.5 h-3.5 text-emerald-400" />
                      Tips Sent
                    </div>
                    <p className="text-xl font-black text-white mt-1">{user.totalMessagesSent}</p>
                  </div>
                </div>

                {/* Optional email opt-in for dual Telegram + Email fitness tips */}
                <div className="rounded-2xl bg-slate-950/60 border border-slate-800 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">Email for Fitness Tips (Optional)</p>
                      <p className="text-[11px] text-slate-400">
                        Receive Coach Simeon daily tips in your inbox alongside Telegram.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={memberEmailInput}
                      onChange={(e) => setMemberEmailInput(e.target.value)}
                      placeholder="you@example.com"
                      className="flex-1 min-h-[42px] rounded-xl bg-slate-900 border border-slate-700 px-3 text-sm text-white"
                    />
                    <button
                      type="button"
                      disabled={savingEmail}
                      onClick={() => void handleSaveMemberEmail()}
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      {savingEmail ? 'Saving...' : 'Save Email'}
                    </button>
                  </div>
                </div>

                {/* Permission banner if bot not started */}
                {!user.botStarted && (
                  <div className="rounded-2xl bg-amber-950/50 border border-amber-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-amber-100 space-y-1">
                      <p className="font-bold text-amber-300">
                        Step required: Start @{botUsername} in Telegram
                      </p>
                      <p>
                        Telegram requires you to tap <strong>Start</strong> on the bot chat before
                        private daily fitness tips can be delivered to you.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTelegramBotLink(botUsername, 'optin')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <span>Start Bot</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {user.botBlocked && (
                  <div className="rounded-2xl bg-rose-950/50 border border-rose-500/40 p-3.5 text-xs text-rose-200">
                    It looks like @{botUsername} is currently blocked in Telegram. Unblock it and
                    send <strong>/resume</strong> to receive daily tips again.
                  </div>
                )}
              </div>

              {/* Daily Tips Settings */}
              <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-base font-extrabold text-white">
                      Automatic Daily Telegram Tips
                    </h4>
                    <p className="text-xs text-slate-400">
                      Personalized to your schedule, timezone, goal, and experience level.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {user.preferences.optedIn && !user.preferences.paused ? (
                      <>
                        <button
                          type="button"
                          disabled={savingPrefs}
                          onClick={() =>
                            void handleSavePrefs({ paused: true }, 'Daily tips paused.')
                          }
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </button>
                        <button
                          type="button"
                          disabled={savingPrefs}
                          onClick={() =>
                            void handleSavePrefs(
                              { optedIn: false, paused: true },
                              'Unsubscribed from daily Telegram tips.'
                            )
                          }
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BellOff className="w-3.5 h-3.5" />
                          Unsubscribe
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={savingPrefs}
                        onClick={() =>
                          void handleSavePrefs(
                            { optedIn: true, paused: false },
                            'Daily Telegram tips enabled!'
                          )
                        }
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {user.preferences.paused ? 'Resume Daily Tips' : 'Opt In to Daily Tips'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Preferred Time
                    </span>
                    <input
                      type="time"
                      value={user.preferences.notificationTime}
                      onChange={(e) =>
                        void handleSavePrefs(
                          { notificationTime: e.target.value },
                          'Notification time updated.'
                        )
                      }
                      className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                    />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Timezone
                    </span>
                    <select
                      value={user.preferences.timezone}
                      onChange={(e) =>
                        void handleSavePrefs({ timezone: e.target.value }, 'Timezone updated.')
                      }
                      className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Fitness Goal
                    </span>
                    <select
                      value={user.preferences.fitnessGoal}
                      onChange={(e) =>
                        void handleSavePrefs(
                          { fitnessGoal: e.target.value },
                          'Fitness goal updated.'
                        )
                      }
                      className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                    >
                      {ALL_GOALS.map((g) => (
                        <option key={g} value={g}>
                          {FITNESS_GOAL_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Experience Level
                    </span>
                    <select
                      value={user.preferences.experienceLevel}
                      onChange={(e) =>
                        void handleSavePrefs(
                          { experienceLevel: e.target.value },
                          'Experience level updated.'
                        )
                      }
                      className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                    >
                      {ALL_LEVELS.map((l) => (
                        <option key={l} value={l}>
                          {EXPERIENCE_LEVEL_LABELS[l]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Topic checkboxes */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Daily Tip Categories
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {ALL_CATEGORIES.map((cat) => {
                      const active = user.preferences.categories.includes(cat);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => toggleCategory(cat)}
                          className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className="truncate">{TELEGRAM_TIP_CATEGORY_LABELS[cat]}</span>
                          {active && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Preview of recommended tip with animated Coach Simeon */}
              {recommendedTip && (
                <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-center">
                  <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 aspect-[4/5] max-h-[280px] mx-auto w-full">
                    {recommendedTip.mediaType === 'video' ? (
                      <video
                        src={recommendedTip.mediaUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={recommendedTip.mediaUrl}
                        alt={recommendedTip.title}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="space-y-3">
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-orange-400">
                      Next Personalized Tip • {TELEGRAM_TIP_CATEGORY_LABELS[recommendedTip.category]}
                    </span>
                    <h4 className="text-lg font-extrabold text-white">{recommendedTip.title}</h4>
                    <p className="text-sm text-slate-300 leading-relaxed">{recommendedTip.message}</p>
                    <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300">
                      <span className="font-bold text-emerald-400">Coach Simeon Cue: </span>
                      {recommendedTip.coachingCue}
                    </div>
                    <button
                      type="button"
                      disabled={sendingTest || !user.botStarted}
                      onClick={() => void handleSendTestTip()}
                      className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-emerald-500 text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                    >
                      {sendingTest ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>Send Me Today’s Tip on Telegram</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ADMIN TAB */}
      {activeSubTab === 'admin' && (
        <div className="space-y-5">
          {!adminToken ? (
            <div className="max-w-md mx-auto rounded-3xl bg-slate-900 border border-slate-800 p-6 space-y-4">
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5 text-orange-400" />
                </div>
                <h3 className="text-lg font-extrabold text-white">
                  {adminNeedsSetup ? 'Initialize Admin Passcode' : 'Administrator Sign-In'}
                </h3>
                <p className="text-xs text-slate-400">
                  {adminNeedsSetup
                    ? 'Create an admin passcode (minimum 8 characters) to unlock user management, daily tip scheduling, and delivery stats.'
                    : 'Enter your administrator passcode to manage Telegram users, tips, media, and broadcasts.'}
                </p>
              </div>

              <form
                onSubmit={adminNeedsSetup ? handleAdminSetup : handleAdminLogin}
                className="space-y-3"
              >
                <input
                  type="password"
                  required
                  value={adminPasscode}
                  onChange={(e) => setAdminPasscode(e.target.value)}
                  placeholder={adminNeedsSetup ? 'Create passcode (min 8 chars)' : 'Admin passcode'}
                  className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3.5 text-sm text-white"
                />
                {adminNeedsSetup && (
                  <input
                    type="password"
                    required
                    value={adminConfirmPasscode}
                    onChange={(e) => setAdminConfirmPasscode(e.target.value)}
                    placeholder="Confirm passcode"
                    className="w-full min-h-[44px] rounded-xl bg-slate-950 border border-slate-700 px-3.5 text-sm text-white"
                  />
                )}
                {adminAuthError && (
                  <div className="text-xs text-rose-200 bg-rose-950/60 border border-rose-500/35 rounded-xl px-3 py-2">
                    {adminAuthError}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={adminAuthLoading}
                  className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-orange-500 to-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {adminAuthLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{adminNeedsSetup ? 'Save Passcode & Open Dashboard' : 'Unlock Dashboard'}</span>
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Admin nav bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-2xl p-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'stats', label: 'Stats & Logs', icon: BarChart3 },
                    { id: 'users', label: 'Users', icon: Users },
                    { id: 'tips', label: 'Daily Tips', icon: Sparkles },
                    { id: 'announcements', label: 'Announcements', icon: Megaphone },
                    { id: 'setup', label: 'Webhook & Guide', icon: BookOpen },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setAdminSection(item.id as typeof adminSection)
                        }
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                          adminSection === item.id
                            ? 'bg-orange-500 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void loadAdminOverview()}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${adminBusy ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTelegramAdminToken(null);
                      setAdminTokenState(null);
                      setOverview(null);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Lock
                  </button>
                </div>
              </div>

              {adminNotice && (
                <div
                  className={`rounded-2xl px-4 py-3 text-sm border flex items-start gap-2 ${
                    adminNotice.type === 'ok'
                      ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-200'
                      : 'bg-rose-950/60 border-rose-500/35 text-rose-200'
                  }`}
                >
                  {adminNotice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  )}
                  <span>{adminNotice.text}</span>
                </div>
              )}

              {/* STATS & LOGS */}
              {adminSection === 'stats' && overview && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Signed-In Users', value: overview.stats.totalUsers },
                      { label: 'Total Logins', value: overview.stats.totalLogins ?? overview.stats.totalUsers },
                      { label: 'Opted-In (TG)', value: overview.stats.optedInUsers },
                      { label: 'Emails Saved', value: overview.stats.emailUsersCount ?? 0 },
                      { label: 'Delivered (24h)', value: overview.stats.last24hDelivered },
                      { label: 'Delivery Rate', value: `${overview.stats.deliveryRate}%` },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5"
                      >
                        <p className="text-[11px] text-slate-400">{kpi.label}</p>
                        <p className="text-xl font-black text-white mt-1">{kpi.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Secret Keys & Service Readiness (never exposes secret values) */}
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
                    <p className="text-xs font-bold text-white">Telegram &amp; Delivery Secret Readiness</p>
                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                      {[
                        { label: 'Bot Token', ok: overview.botConfigured },
                        { label: 'Webhook Secret', ok: overview.webhookSecretConfigured },
                        { label: 'Session Secret', ok: Boolean(overview.sessionSecretConfigured) },
                        { label: 'Scheduler', ok: overview.schedulerRunning },
                        { label: 'Email Service', ok: Boolean(overview.emailConfigured) },
                      ].map((item) => (
                        <span
                          key={item.label}
                          className={`px-2.5 py-1 rounded-lg border ${
                            item.ok
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : 'bg-amber-500/15 text-amber-200 border-amber-500/35'
                          }`}
                        >
                          {item.label}: {item.ok ? 'Ready' : 'Optional / Missing'}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-300 space-y-0.5">
                      <p className="font-bold text-white">Scheduler Controls</p>
                      <p>
                        Bot: @{overview.botUsername} • Blocked: {overview.stats.blockedUsers} • Rate-Limited:{' '}
                        {overview.stats.rateLimitedCount} • Emails Sent: {overview.stats.totalEmailsSent ?? 0}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={adminBusy}
                        onClick={() => void handleTriggerScheduler(false)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                      >
                        Run Due Jobs Now
                      </button>
                      <button
                        type="button"
                        disabled={adminBusy}
                        onClick={() => void handleTriggerScheduler(true)}
                        className="min-h-[38px] px-3.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-xs font-bold text-white cursor-pointer"
                      >
                        Send Today’s Tip to All Opted-In
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-800 text-sm font-bold text-white">
                      Recent Delivery Logs ({overview.deliveryLogs.length})
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-950/70 text-slate-400">
                          <tr>
                            <th className="px-3 py-2.5">User</th>
                            <th className="px-3 py-2.5">Type</th>
                            <th className="px-3 py-2.5">Title</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Time</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70 text-slate-200">
                          {overview.deliveryLogs.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                                No deliveries recorded yet.
                              </td>
                            </tr>
                          ) : (
                            overview.deliveryLogs.map((log) => (
                              <tr key={log.id}>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  {log.userDisplayName}
                                  {log.username ? ` (@${log.username})` : ''}
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap text-slate-400">
                                  {log.kind.replace(/_/g, ' ')}
                                </td>
                                <td className="px-3 py-2 max-w-[200px] truncate">{log.title}</td>
                                <td className="px-3 py-2 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                      log.status === 'delivered'
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : log.status === 'blocked' || log.status === 'failed'
                                          ? 'bg-rose-500/20 text-rose-300'
                                          : 'bg-amber-500/20 text-amber-300'
                                    }`}
                                  >
                                    {log.status.replace(/_/g, ' ')}
                                  </span>
                                </td>
                                <td className="px-3 py-2 whitespace-nowrap text-slate-400">
                                  {new Date(log.createdAt).toLocaleString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* USERS */}
              {adminSection === 'users' && overview && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search registered Telegram users by name, @username, or ID..."
                    className="w-full min-h-[44px] rounded-xl bg-slate-900 border border-slate-700 px-3.5 text-sm text-white"
                  />
                  <div className="space-y-2.5">
                    {filteredUsers.length === 0 ? (
                      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center text-sm text-slate-400">
                        No Telegram users registered yet. Once users sign in or send /start to @
                        {botUsername}, they appear here.
                      </div>
                    ) : (
                      filteredUsers.map((u) => (
                        <div
                          key={u.telegramId}
                          className="rounded-2xl bg-slate-900 border border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3">
                            <TelegramAvatar user={u} size="sm" />
                            <div>
                              <p className="text-sm font-bold text-white">
                                {[u.firstName, u.lastName].filter(Boolean).join(' ')}{' '}
                                <span className="text-xs font-normal text-slate-400">
                                  {u.username ? `@${u.username}` : `ID ${u.telegramId}`}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {u.preferences.notificationTime} ({u.preferences.timezone}) •{' '}
                                {u.preferences.fitnessGoal.replace(/_/g, ' ')} •{' '}
                                Logins: {u.loginCount || 1} ({(u.lastAuthMethod || 'mini_app').replace('_', ' ')}) •{' '}
                                {u.botStarted ? 'Bot started' : 'Bot not started'}
                                {u.botBlocked ? ' • BLOCKED' : ''} • TG Sent: {u.totalMessagesSent}
                                {u.email ? ` • Email: ${u.email} (${u.totalEmailsSent || 0} sent)` : ' • No email'}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                Last sign-in: {new Date(u.lastLoginAt).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={adminBusy || !u.botStarted || u.botBlocked}
                              onClick={() => void handleSendUserTip(u.telegramId, 'telegram')}
                              className="min-h-[34px] px-2.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/35 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                            >
                              Send TG
                            </button>
                            <button
                              type="button"
                              disabled={adminBusy || !u.email}
                              onClick={() => void handleSendUserTip(u.telegramId, 'email')}
                              className="min-h-[34px] px-2.5 rounded-xl bg-orange-500/20 text-orange-300 border border-orange-500/35 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                              title={u.email ? `Send tip to ${u.email}` : 'User has not added an email'}
                            >
                              Send Email
                            </button>
                            <select
                              value={u.subscriptionStatus}
                              onChange={(e) =>
                                void handleAdminUserPatch(u.telegramId, {
                                  subscriptionStatus: e.target.value as SubscriptionStatus,
                                })
                              }
                              className="min-h-[36px] rounded-xl bg-slate-950 border border-slate-700 px-2.5 text-xs text-white"
                            >
                              <option value="free">Free</option>
                              <option value="active">Active</option>
                              <option value="paused">Paused</option>
                              <option value="expired">Expired</option>
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                void handleAdminUserPatch(u.telegramId, {
                                  optedIn: !u.preferences.optedIn,
                                  paused: u.preferences.optedIn,
                                })
                              }
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                                u.preferences.optedIn && !u.preferences.paused
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-800 text-slate-300 border border-slate-700'
                              }`}
                            >
                              {u.preferences.optedIn && !u.preferences.paused
                                ? 'Daily Tips On'
                                : 'Daily Tips Off'}
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TIPS CRUD & UPLOAD */}
              {adminSection === 'tips' && overview && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSaveTip}
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-extrabold text-white">
                        {editingTipId ? 'Edit Daily Fitness Tip' : 'Create / Schedule Daily Tip'}
                      </h4>
                      {editingTipId && (
                        <button
                          type="button"
                          onClick={resetTipForm}
                          className="text-xs text-slate-400 hover:text-white cursor-pointer"
                        >
                          Cancel edit
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={tipTitle}
                        onChange={(e) => setTipTitle(e.target.value)}
                        placeholder="Tip title"
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      />
                      <select
                        value={tipCategory}
                        onChange={(e) => setTipCategory(e.target.value as TelegramTipCategory)}
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      >
                        {ALL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {TELEGRAM_TIP_CATEGORY_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <textarea
                      required
                      rows={3}
                      value={tipMessage}
                      onChange={(e) => setTipMessage(e.target.value)}
                      placeholder="Write the daily fitness message..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-white"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={tipCue}
                        onChange={(e) => setTipCue(e.target.value)}
                        placeholder="Coach Simeon coaching cue"
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white sm:col-span-2"
                      />
                      <input
                        type="text"
                        value={tipDuration}
                        onChange={(e) => setTipDuration(e.target.value)}
                        placeholder="Duration (e.g. 8 mins)"
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      />
                    </div>

                    {/* Media picker + Upload */}
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-4 items-start">
                      <div className="space-y-3">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-slate-400 uppercase">
                            Animated Exercise Demonstration
                          </span>
                          <select
                            value={tipMediaUrl}
                            onChange={(e) => {
                              const found = overview.demoAssets.find((a) => a.url === e.target.value);
                              setTipMediaUrl(e.target.value);
                              if (found) setTipMediaType(found.mediaType);
                            }}
                            className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                          >
                            {overview.demoAssets.map((a) => (
                              <option key={a.id} value={a.url}>
                                {a.source === 'uploaded' ? '[Uploaded] ' : ''}
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={uploadLabel}
                            onChange={(e) => setUploadLabel(e.target.value)}
                            placeholder="Label for new demo upload"
                            className="flex-1 min-w-[160px] min-h-[38px] rounded-lg bg-slate-900 border border-slate-700 px-2.5 text-xs text-white"
                          />
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/gif,image/png,image/jpeg,image/webp,video/mp4"
                            className="hidden"
                            onChange={(e) => void handleUploadDemo(e.target.files?.[0] || null)}
                          />
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="min-h-[38px] px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {uploading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>Upload Demo</span>
                          </button>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-bold text-slate-400 uppercase">
                            Optional Schedule Date/Time (one-off broadcast)
                          </span>
                          <input
                            type="datetime-local"
                            value={tipScheduledFor}
                            onChange={(e) => setTipScheduledFor(e.target.value)}
                            className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                          />
                        </label>
                      </div>

                      <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 aspect-[4/5] max-h-[210px] w-full">
                        {tipMediaType === 'video' ? (
                          <video
                            src={tipMediaUrl}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={tipMediaUrl}
                            alt="Selected Coach Simeon demo"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-orange-500 to-emerald-500 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{editingTipId ? 'Save Changes' : 'Save Daily Tip'}</span>
                    </button>
                  </form>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {overview.tips.map((tip) => (
                      <div
                        key={tip.id}
                        className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex gap-3"
                      >
                        <img
                          src={tip.mediaUrl}
                          alt={tip.title}
                          className="w-20 h-24 rounded-xl object-cover border border-slate-700 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-orange-400 truncate">
                              {TELEGRAM_TIP_CATEGORY_LABELS[tip.category]}
                            </span>
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                              {tip.status}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-white truncate">{tip.title}</p>
                          <p className="text-xs text-slate-400 line-clamp-2">{tip.message}</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <button
                              type="button"
                              disabled={adminBusy}
                              onClick={() => void handleSendTipNow(tip.id, 'telegram')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Send TG
                            </button>
                            <button
                              type="button"
                              disabled={adminBusy}
                              onClick={() => void handleSendTipNow(tip.id, 'email')}
                              className="px-2.5 py-1 rounded-lg bg-orange-500/20 text-orange-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Send Email
                            </button>
                            <button
                              type="button"
                              disabled={adminBusy}
                              onClick={() => void handleSendTipNow(tip.id, 'both')}
                              className="px-2.5 py-1 rounded-lg bg-sky-500/20 text-sky-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Send Both
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTipId(tip.id);
                                setTipTitle(tip.title);
                                setTipCategory(tip.category);
                                setTipMessage(tip.message);
                                setTipCue(tip.coachingCue);
                                setTipDuration(tip.durationLabel || '');
                                setTipMediaUrl(tip.mediaUrl);
                                setTipMediaType(tip.mediaType);
                                setTipGoals(tip.targetGoals);
                                setTipLevels(tip.targetLevels);
                                setTipScheduledFor(
                                  tip.scheduledFor ? tip.scheduledFor.slice(0, 16) : ''
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-bold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteTip(tip.id)}
                              className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ANNOUNCEMENTS */}
              {adminSection === 'announcements' && overview && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSendAnnouncement}
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3"
                  >
                    <h4 className="text-sm font-extrabold text-white">
                      Send or Schedule Announcement
                    </h4>
                    <input
                      type="text"
                      required
                      value={annTitle}
                      onChange={(e) => setAnnTitle(e.target.value)}
                      placeholder="Announcement headline"
                      className="w-full min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                    />
                    <textarea
                      required
                      rows={3}
                      value={annMessage}
                      onChange={(e) => setAnnMessage(e.target.value)}
                      placeholder="Message to send to your Telegram members..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 text-sm text-white"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={annAudience}
                        onChange={(e) =>
                          setAnnAudience(
                            e.target.value as 'opted_in' | 'active_subscribers' | 'all_started'
                          )
                        }
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      >
                        <option value="opted_in">Opted-In Daily Tip Users</option>
                        <option value="active_subscribers">Active Subscribers Only</option>
                        <option value="all_started">All Users Who Started Bot</option>
                      </select>
                      <select
                        value={annMediaUrl}
                        onChange={(e) => setAnnMediaUrl(e.target.value)}
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      >
                        <option value="">Text only (no attachment)</option>
                        {overview.demoAssets.map((a) => (
                          <option key={a.id} value={a.url}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="datetime-local"
                        value={annScheduledFor}
                        onChange={(e) => setAnnScheduledFor(e.target.value)}
                        className="min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={adminBusy}
                      className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-orange-500 to-emerald-500 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Megaphone className="w-4 h-4" />
                      <span>
                        {annScheduledFor ? 'Schedule Announcement' : 'Send Announcement Now'}
                      </span>
                    </button>
                  </form>

                  <div className="space-y-2">
                    {overview.announcements.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 flex flex-wrap justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-white text-sm">{ann.title}</p>
                          <p className="text-slate-400 mt-0.5">{ann.message}</p>
                        </div>
                        <div className="text-right text-slate-400">
                          <span className="uppercase font-bold text-emerald-300">{ann.status}</span>
                          <p>
                            Delivered: {ann.deliveredCount}/{ann.recipientCount}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* WEBHOOK & GUIDE */}
              {adminSection === 'setup' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                      <Webhook className="w-4 h-4 text-sky-400" />
                      <span>Register Bot Webhook for @{botUsername}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={webhookBaseUrl}
                        onChange={(e) => setWebhookBaseUrl(e.target.value)}
                        placeholder="https://your-deployed-app-url.com"
                        className="flex-1 min-h-[42px] rounded-xl bg-slate-950 border border-slate-700 px-3 text-sm text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSetWebhook()}
                        className="min-h-[42px] px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Set Webhook
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCheckWebhook()}
                        className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        Check Status
                      </button>
                    </div>
                    {webhookInfoText && (
                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-sky-200 font-mono break-all">
                        {webhookInfoText}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3 text-xs text-slate-300">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                      <Settings2 className="w-4 h-4 text-orange-400" />
                      <span>Required Environment Variables</span>
                    </div>
                    <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[11px] overflow-x-auto text-emerald-300">
{`TELEGRAM_BOT_TOKEN=<your token from @BotFather>
TELEGRAM_BOT_USERNAME=SimeonfitnessappBot
TELEGRAM_WEBHOOK_SECRET=<random 32+ char secret>
TELEGRAM_ADMIN_PASSCODE=<strong admin passcode>
TELEGRAM_MINI_APP_URL=https://<your-deployed-domain>`}
                    </pre>
                    <p className="text-slate-400">
                      Full BotFather setup, Mini App configuration, deployment steps, webhook curl
                      commands, and testing checklist are documented in{' '}
                      <code className="text-sky-300">docs/TELEGRAM_SETUP.md</code>.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
