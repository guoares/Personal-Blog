import { NextRequest, NextResponse } from 'next/server';
import { getApprovedComments, getDb, getSiteSettings } from '@/lib/db';
import { checkRateLimit } from '@/lib/auth';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = getDb();
  const post = db
    .prepare("SELECT id FROM posts WHERE slug = ? AND status = 'published'")
    .get(slug) as { id: number } | undefined;

  if (!post) {
    return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  }

  return NextResponse.json({ comments: getApprovedComments(post.id) });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';

  if (!checkRateLimit(`comment:${ip}`, 6, 1000 * 60 * 10)) {
    return NextResponse.json({ error: '留言太频繁啦，请稍后再试' }, { status: 429 });
  }

  const db = getDb();
  const post = db
    .prepare("SELECT id FROM posts WHERE slug = ? AND status = 'published'")
    .get(slug) as { id: number } | undefined;

  if (!post) {
    return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
  }

  // Honeypot anti-bot field
  if (body.website && String(body.website).trim() !== '') {
    return NextResponse.json({ ok: true, status: 'approved' });
  }

  const authorName = String(body.author_name || '').trim().slice(0, 40);
  const authorEmail = String(body.author_email || '').trim().slice(0, 100);
  const content = String(body.content || '').trim().slice(0, 1200);
  const parentId = body.parent_id ? Number(body.parent_id) : null;

  if (!authorName) {
    return NextResponse.json({ error: '请填写你的昵称' }, { status: 400 });
  }
  if (!content) {
    return NextResponse.json({ error: '请写点留言内容吧' }, { status: 400 });
  }

  const settings = getSiteSettings();
  const status = settings.comment_require_approval ? 'pending' : 'approved';
  const nowIso = new Date().toISOString();

  const result = db
    .prepare(`
      INSERT INTO comments (post_id, parent_id, author_name, author_email, content, is_admin_reply, status, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `)
    .run(post.id, parentId, authorName, authorEmail, content, status, nowIso);

  return NextResponse.json({
    ok: true,
    status,
    comment: {
      id: Number(result.lastInsertRowid),
      post_id: post.id,
      parent_id: parentId,
      author_name: authorName,
      author_email: '',
      content,
      is_admin_reply: 0,
      status,
      created_at: nowIso,
    },
  });
}
