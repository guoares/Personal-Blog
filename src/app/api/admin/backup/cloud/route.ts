import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getAdminSiteSettings } from '@/lib/db';
import { runWebDavCloudBackup } from '@/lib/cloudBackup';

export async function POST(req: NextRequest) {
  // Allow either logged-in admin OR local cron job authenticated with SESSION_SECRET
  const cronSecret = req.headers.get('x-cron-secret') || '';
  const expectedSecret = process.env.SESSION_SECRET || '';
  const isCron = Boolean(expectedSecret && cronSecret && cronSecret === expectedSecret);

  if (!isCron) {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const settings = getAdminSiteSettings();
  if (isCron && !settings.webdav_enabled) {
    return NextResponse.json({ ok: true, skipped: true, message: '云端自动备份未开启' });
  }

  const body = await req.json().catch(() => ({}));
  const result = await runWebDavCloudBackup(
    isCron
      ? undefined
      : {
          url: body?.webdav_url,
          username: body?.webdav_username,
          password: body?.webdav_password,
          keepCount: body?.webdav_keep_count,
        }
  );

  if (!result.ok) {
    return NextResponse.json({ error: result.message }, { status: 400 });
  }
  return NextResponse.json(result);
}
