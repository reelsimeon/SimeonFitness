import type {
  TelegramIntegrationStatus,
  TelegramUserProfile,
} from '../types/telegramTypes';

interface TelegramWebAppInstance {
  initData?: string;
  platform?: string;
  colorScheme?: 'light' | 'dark';
  ready?: () => void;
  expand?: () => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
    onSimeonTelegramAuth?: (user: Record<string, unknown>) => void;
  }
}

// Keep auth session tokens strictly in JS memory — never store them in localStorage or sessionStorage.
let inMemoryUserToken: string | null = null;
let inMemoryAdminToken: string | null = null;
let cachedUser: TelegramUserProfile | null = null;

type Listener = (user: TelegramUserProfile | null) => void;
const userListeners = new Set<Listener>();

function notifyUserListeners() {
  for (const fn of userListeners) {
    fn(cachedUser);
  }
}

export function subscribeTelegramUser(fn: Listener): () => void {
  userListeners.add(fn);
  fn(cachedUser);
  return () => userListeners.delete(fn);
}

export function getTelegramUserToken(): string | null {
  return inMemoryUserToken;
}

export function getTelegramAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function setTelegramAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
}

export function getCachedTelegramUser(): TelegramUserProfile | null {
  return cachedUser;
}

export function setTelegramSession(token: string | null, user: TelegramUserProfile | null): void {
  inMemoryUserToken = token;
  cachedUser = user;
  notifyUserListeners();
}

export function clearTelegramSession(): void {
  inMemoryUserToken = null;
  cachedUser = null;
  notifyUserListeners();
}

export function getTelegramWebApp(): TelegramWebAppInstance | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp ?? null;
}

export function initTelegramMiniApp(): { insideMiniApp: boolean; initData: string } {
  const wa = getTelegramWebApp();
  if (!wa) return { insideMiniApp: false, initData: '' };
  const initData = typeof wa.initData === 'string' ? wa.initData : '';
  if (initData) {
    try {
      wa.ready?.();
      wa.expand?.();
    } catch {
      // Ignore SDK errors outside Telegram container
    }
    return { insideMiniApp: true, initData };
  }
  return { insideMiniApp: false, initData: '' };
}

export function isSafeHttpsUrl(url?: string): boolean {
  return Boolean(url && /^https:\/\//i.test(url));
}

export function openTelegramBotLink(botUsername: string, startParam = 'app'): void {
  const cleanUser = botUsername.replace(/^@/, '');
  const url = `https://t.me/${cleanUser}?start=${encodeURIComponent(startParam)}`;
  const wa = getTelegramWebApp();
  if (wa?.openTelegramLink && wa.initData) {
    wa.openTelegramLink(url);
    return;
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.click();
}

export async function fetchTelegramStatus(): Promise<TelegramIntegrationStatus | null> {
  try {
    const res = await fetch('/api/telegram/status');
    if (!res.ok) return null;
    return (await res.json()) as TelegramIntegrationStatus;
  } catch {
    return null;
  }
}

export async function authenticateWithMiniApp(
  initData: string
): Promise<{ ok: true; user: TelegramUserProfile } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/telegram/auth/webapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sessionToken || !data.user) {
      return { ok: false, error: data.error || 'Could not verify Telegram Mini App session.' };
    }
    setTelegramSession(data.sessionToken, data.user);
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: 'Network error connecting to Telegram authentication service.' };
  }
}

export async function authenticateWithWidgetPayload(
  payload: Record<string, unknown>
): Promise<{ ok: true; user: TelegramUserProfile } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/telegram/auth/widget', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.sessionToken || !data.user) {
      return { ok: false, error: data.error || 'Could not verify Telegram login.' };
    }
    setTelegramSession(data.sessionToken, data.user);
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: 'Network error verifying Telegram login.' };
  }
}

export async function syncTelegramWorkoutProgress(patch: {
  completedWorkouts?: number;
  streakDays?: number;
  totalMinutes?: number;
  hydrationGlasses?: number;
  lastWorkoutTitle?: string;
  lastWorkoutAt?: string;
}): Promise<void> {
  if (!inMemoryUserToken) return;
  try {
    const res = await fetch('/api/telegram/progress', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inMemoryUserToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.user) {
        cachedUser = data.user;
        notifyUserListeners();
      }
    }
  } catch {
    // Non-fatal background sync
  }
}

export function getTelegramAuthHeaders(): Record<string, string> {
  return inMemoryUserToken ? { Authorization: `Bearer ${inMemoryUserToken}` } : {};
}

export function getAdminAuthHeaders(): Record<string, string> {
  return inMemoryAdminToken ? { Authorization: `Bearer ${inMemoryAdminToken}` } : {};
}
