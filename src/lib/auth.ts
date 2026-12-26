import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const SESSION_COOKIE = 'pb_admin_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 14; // 14 days
const UNLOCK_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || 'warm-personal-blog-default-secret-change-in-env';
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSessionToken(username: string): string {
  const payload = JSON.stringify({
    u: username,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { username: string } | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      u?: string;
      exp?: number;
    };
    if (!parsed.u || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { username: parsed.u };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<{ username: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export function setSessionCookie(response: NextResponse, username: string): void {
  const token = createSessionToken(username);
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_HTTP_COOKIE !== '1',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

// Signed cookie token for password-protected posts
export function createPostUnlockToken(postId: number, accessPassword: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`post-unlock:${postId}:${accessPassword}`)
    .digest('base64url');
}

export async function isPostUnlocked(postId: number, accessPassword: string): Promise<boolean> {
  if (!accessPassword) return true;
  const cookieStore = await cookies();
  const token = cookieStore.get(`pb_unlock_${postId}`)?.value;
  if (!token) return false;
  const expected = createPostUnlockToken(postId, accessPassword);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function setPostUnlockCookie(response: NextResponse, postId: number, accessPassword: string): void {
  const token = createPostUnlockToken(postId, accessPassword);
  response.cookies.set(`pb_unlock_${postId}`, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.ALLOW_HTTP_COOKIE !== '1',
    path: '/',
    maxAge: UNLOCK_MAX_AGE,
  });
}

// Privacy-friendly daily salted visitor hash (never stores raw IP)
export function createDailyVisitorHash(ip: string, ua: string, dateStr: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${dateStr}|${ip}|${ua.slice(0, 120)}`)
    .digest('hex')
    .slice(0, 16);
}

// Simple in-memory rate limiter for login, unlock, and public comment submission
const rateStore = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxAttempts: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateStore.size > 2000) {
    for (const [k, v] of rateStore.entries()) {
      if (v.resetAt < now) {
        rateStore.delete(k);
      }
    }
    // Hard cap safeguard against sudden flood
    if (rateStore.size > 5000) {
      const excess = rateStore.size - 3000;
      let removed = 0;
      for (const k of rateStore.keys()) {
        rateStore.delete(k);
        removed += 1;
        if (removed >= excess) break;
      }
    }
  }

  const entry = rateStore.get(key);
  if (!entry || entry.resetAt < now) {
    rateStore.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

