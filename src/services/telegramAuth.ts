import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

// Ephemeral fallback ensures sessions remain cryptographically signed even when SESSION_SECRET is unset.
const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const MAX_AUTH_AGE_SECONDS = 86_400; // 24 hours

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SESSION_SECRET;
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(aHex) || !/^[0-9a-f]+$/i.test(bHex)) return false;
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf-8');
  const bBuf = Buffer.from(b, 'utf-8');
  if (aBuf.length !== bBuf.length) {
    // Compare dummy buffer to reduce length timing signal
    crypto.timingSafeEqual(aBuf, aBuf);
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export interface ValidatedTelegramIdentity {
  telegramId: string;
  firstName: string;
  lastName?: string;
  username?: string;
  photoUrl?: string;
  languageCode?: string;
  authDate: number;
}

/**
 * Validates Telegram Mini App `initData` using HMAC-SHA256 with key HMAC_SHA256("WebAppData", botToken).
 * Never trust unverified `initDataUnsafe`.
 */
export function validateTelegramWebAppInitData(
  initData: string,
  botToken: string
): { ok: true; user: ValidatedTelegramIdentity } | { ok: false; error: string } {
  if (!initData || typeof initData !== 'string') {
    return { ok: false, error: 'Missing Telegram Mini App initData.' };
  }
  if (!botToken) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }

  const params = new URLSearchParams(initData);
  const receivedHash = params.get('hash');
  if (!receivedHash) {
    return { ok: false, error: 'Missing signature hash in Telegram initData.' };
  }

  const pairs: string[] = [];
  for (const [key, value] of params.entries()) {
    if (key === 'hash') continue;
    pairs.push(`${key}=${value}`);
  }
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (!timingSafeHexEqual(receivedHash, expectedHash)) {
    return { ok: false, error: 'Invalid Telegram Mini App signature.' };
  }

  const authDate = Number(params.get('auth_date') || '0');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > MAX_AUTH_AGE_SECONDS) {
    return { ok: false, error: 'Telegram authentication data has expired. Please reopen the Mini App.' };
  }
  if (authDate - nowSec > 300) {
    return { ok: false, error: 'Invalid Telegram auth_date timestamp.' };
  }

  const rawUser = params.get('user');
  if (!rawUser) {
    return { ok: false, error: 'Missing user payload in Telegram initData.' };
  }

  try {
    const parsed = JSON.parse(rawUser) as Record<string, unknown>;
    if (!parsed.id) return { ok: false, error: 'Missing Telegram user ID.' };
    return {
      ok: true,
      user: {
        telegramId: String(parsed.id),
        firstName: typeof parsed.first_name === 'string' ? parsed.first_name : 'Athlete',
        lastName: typeof parsed.last_name === 'string' ? parsed.last_name : undefined,
        username: typeof parsed.username === 'string' ? parsed.username : undefined,
        photoUrl:
          typeof parsed.photo_url === 'string' && /^https:\/\//i.test(parsed.photo_url)
            ? parsed.photo_url
            : undefined,
        languageCode: typeof parsed.language_code === 'string' ? parsed.language_code : undefined,
        authDate,
      },
    };
  } catch {
    return { ok: false, error: 'Malformed user JSON inside Telegram initData.' };
  }
}

/**
 * Validates Telegram Login Widget payload using HMAC-SHA256 with key SHA256(botToken).
 */
export function validateTelegramWidgetData(
  payload: Record<string, unknown>,
  botToken: string
): { ok: true; user: ValidatedTelegramIdentity } | { ok: false; error: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Missing Telegram login payload.' };
  }
  if (!botToken) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }

  const receivedHash = typeof payload.hash === 'string' ? payload.hash : '';
  if (!receivedHash) {
    return { ok: false, error: 'Missing Telegram login hash.' };
  }

  const allowedKeys = ['id', 'first_name', 'last_name', 'username', 'photo_url', 'auth_date'];
  const pairs: string[] = [];
  for (const key of allowedKeys) {
    const value = payload[key];
    if (value !== undefined && value !== null && String(value) !== '') {
      pairs.push(`${key}=${String(value)}`);
    }
  }
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHash('sha256').update(botToken).digest();
  const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  if (!timingSafeHexEqual(receivedHash, expectedHash)) {
    return { ok: false, error: 'Invalid Telegram login signature.' };
  }

  const authDate = Number(payload.auth_date || '0');
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0 || nowSec - authDate > MAX_AUTH_AGE_SECONDS) {
    return { ok: false, error: 'Telegram login data has expired. Please try again.' };
  }
  if (authDate - nowSec > 300) {
    return { ok: false, error: 'Invalid Telegram login timestamp.' };
  }

  if (!payload.id) {
    return { ok: false, error: 'Missing Telegram user ID.' };
  }

  return {
    ok: true,
    user: {
      telegramId: String(payload.id),
      firstName: typeof payload.first_name === 'string' ? payload.first_name : 'Athlete',
      lastName: typeof payload.last_name === 'string' ? payload.last_name : undefined,
      username: typeof payload.username === 'string' ? payload.username : undefined,
      photoUrl:
        typeof payload.photo_url === 'string' && /^https:\/\//i.test(payload.photo_url)
          ? payload.photo_url
          : undefined,
      authDate,
    },
  };
}

export interface SessionClaims {
  role: 'user' | 'admin';
  sub: string;
  exp: number;
}

export function issueSessionToken(role: 'user' | 'admin', subject: string, ttlSeconds = 7 * 86_400): string {
  const payload: SessionClaims = {
    role,
    sub: subject,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, receivedSig] = parts;
  if (!encoded || !receivedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  if (!timingSafeStringEqual(receivedSig, expectedSig)) return null;

  try {
    const claims = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionClaims;
    if (!claims || (claims.role !== 'user' && claims.role !== 'admin')) return null;
    if (!claims.sub || typeof claims.exp !== 'number') return null;
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return undefined;
  if (!header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

export interface AuthenticatedRequest extends Request {
  telegramSession?: SessionClaims;
}

export function requireTelegramUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const claims = verifySessionToken(extractBearerToken(req));
  if (!claims || claims.role !== 'user') {
    res.status(401).json({ error: 'Telegram authentication required.' });
    return;
  }
  req.telegramSession = claims;
  next();
}

export function requireTelegramAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const claims = verifySessionToken(extractBearerToken(req));
  if (!claims || claims.role !== 'admin') {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  req.telegramSession = claims;
  next();
}

export function hashPasscode(passcode: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasscodeHash(passcode: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return timingSafeHexEqual(derived, expectedHash);
}
