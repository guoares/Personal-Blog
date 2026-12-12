import { NextRequest, NextResponse } from 'next/server';
import { getSiteSettings } from '@/lib/db';
import { checkRateLimit, clearSessionCookie, getAdminSession, setSessionCookie, verifyPassword } from '@/lib/auth';

export async function GET() {
  const session = await getAdminSession();
  return NextResponse.json({ authenticated: Boolean(session), username: session?.username || null });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (!checkRateLimit(`login:${ip}`, 10, 1000 * 60 * 15)) {
    return NextResponse.json({ error: '登录尝试过于频繁，请 15 分钟后再试' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const username = String(body?.username || '').trim();
  const password = String(body?.password || '');

  const settings = getSiteSettings(true);
  if (username !== settings.admin_username || !verifyPassword(password, settings.admin_password_hash || '')) {
    return NextResponse.json({ error: '账号或密码不正确' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, username });
  setSessionCookie(res, username);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
