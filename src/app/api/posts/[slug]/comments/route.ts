import { NextRequest, NextResponse } from 'next/server';
import { getApprovedComments, getDb, getSiteSettings } from '@/lib/db';
import { checkRateLimit, getAdminSession, isPostUnlocked } from '@/lib/auth';
import { sendCommentNotification } from '@/lib/notify';

type CommentPostRow = {
  id: number;
  title: string;
  slug: string;
  visibility: string;
  access_password: string;
};

function decodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function findAccessiblePost(slug: string): Promise<CommentPostRow | null> {
  const db = getDb();
  const decoded = decodeSlug(slug);
  const nowIso = new Date().toISOString();
  const post = db
    .prepare(
      "SELECT id, title, slug, visibility, access_password FROM posts WHERE slug = ? AND status = 'published' AND published_at <= ? AND visibility != 'private'"
    )
    .get(decoded, nowIso) as CommentPostRow | undefined;

  if (!post) return null;

  if (post.visibility === 'password') {
    const admin = await getAdminSession();
    const unlocked = await isPostUnlocked(post.id, post.access_password || '');
    if (!admin && !unlocked) return null;
  }

  return post;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const post = await findAccessiblePost(slug);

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

  const post = await findAccessiblePost(slug);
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
  const db = getDb();

  const result = db
    .prepare(`
      INSERT INTO comments (post_id, parent_id, author_name, author_email, content, is_admin_reply, status, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `)
    .run(post.id, parentId, authorName, authorEmail, content, status, nowIso);

  const siteUrl = (settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/$/, '');
  const statusLabel = status === 'pending' ? '（待审核，请前往后台处理）' : '';
  void sendCommentNotification({
    title: `【${settings.site_name}】收到来自 ${authorName} 的新留言`,
    body: `文章：《${post.title}》${statusLabel}\n留言人：${authorName}${authorEmail ? ` (${authorEmail})` : ''}\n内容：\n${content}`,
    link: `${siteUrl}/admin/comments`,
  }).catch(() => {});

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

