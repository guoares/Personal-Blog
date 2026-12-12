import { NextRequest, NextResponse } from 'next/server';
import { getDb, getSiteSettings } from '@/lib/db';
import { getAdminSession, hashPassword, setSessionCookie, verifyPassword } from '@/lib/auth';

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const currentPassword = String(body?.current_password || '');
  const newUsername = String(body?.new_username || '').trim();
  const newPassword = String(body?.new_password || '');

  const settings = getSiteSettings(true);
  if (!verifyPassword(currentPassword, settings.admin_password_hash || '')) {
    return NextResponse.json({ error: '当前密码不正确' }, { status: 400 });
  }
  if (newPassword && newPassword.length < 6) {
    return NextResponse.json({ error: '新密码长度不能少于 6 位' }, { status: 400 });
  }

  const finalUsername = newUsername || settings.admin_username;
  const finalHash = newPassword ? hashPassword(newPassword) : settings.admin_password_hash;

  const db = getDb();
  db.prepare('UPDATE site_settings SET admin_username = ?, admin_password_hash = ? WHERE id = 1').run(
    finalUsername,
    finalHash
  );

  const res = NextResponse.json({ ok: true, username: finalUsername });
  setSessionCookie(res, finalUsername);
  return res;
}
