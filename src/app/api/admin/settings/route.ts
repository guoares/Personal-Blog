import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getSiteSettings } from '@/lib/db';
import { sanitizeRichHtml } from '@/lib/html';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  return NextResponse.json({ settings: getSiteSettings(false) });
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: '请求格式错误' }, { status: 400 });

  const current = getSiteSettings(false);
  const db = getDb();

  db.prepare(`
    UPDATE site_settings SET
      site_name = ?,
      site_subtitle = ?,
      site_url = ?,
      blogger_name = ?,
      blogger_bio = ?,
      blogger_avatar = ?,
      welcome_quote = ?,
      about_html = ?,
      wechat_id = ?,
      email = ?,
      github_url = ?,
      footer_text = ?,
      icp_number = ?,
      comment_require_approval = ?
    WHERE id = 1
  `).run(
    String(body.site_name ?? current.site_name).trim() || '暖灯札记',
    String(body.site_subtitle ?? current.site_subtitle).trim(),
    String(body.site_url ?? current.site_url).trim() || 'https://blog.bh9fdz.cn',
    String(body.blogger_name ?? current.blogger_name).trim() || 'BH9FDZ',
    String(body.blogger_bio ?? current.blogger_bio).trim(),
    String(body.blogger_avatar ?? current.blogger_avatar).trim() || '/images/seed/avatar.jpg',
    String(body.welcome_quote ?? current.welcome_quote).trim(),
    body.about_html !== undefined ? sanitizeRichHtml(String(body.about_html)) : current.about_html,
    String(body.wechat_id ?? current.wechat_id).trim(),
    String(body.email ?? current.email).trim(),
    String(body.github_url ?? current.github_url).trim(),
    String(body.footer_text ?? current.footer_text).trim(),
    String(body.icp_number ?? current.icp_number).trim(),
    body.comment_require_approval ? 1 : 0
  );

  return NextResponse.json({ ok: true, settings: getSiteSettings(false) });
}
