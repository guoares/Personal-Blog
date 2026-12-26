import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, parsePostRow } from '@/lib/db';
import { detectHasVideo, extractPlainText, sanitizeRichHtml, slugify } from '@/lib/html';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(Number(id)) as
    | Record<string, unknown>
    | undefined;
  if (!row) return NextResponse.json({ error: '文章不存在' }, { status: 404 });

  return NextResponse.json({ post: parsePostRow(row, false) });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const { id } = await context.params;
  const postId = Number(id);
  const db = getDb();
  const current = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as
    | Record<string, unknown>
    | undefined;
  if (!current) return NextResponse.json({ error: '文章不存在' }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: '请求格式错误' }, { status: 400 });

  const title = String(body.title ?? current.title).trim();
  if (!title) return NextResponse.json({ error: '请填写文章标题' }, { status: 400 });

  const visibility =
    body.visibility !== undefined
      ? body.visibility === 'private' || body.visibility === 'password'
        ? body.visibility
        : 'public'
      : String(current.visibility || 'public');
  const accessPassword =
    visibility === 'password'
      ? String(body.access_password ?? current.access_password ?? '').trim().slice(0, 64)
      : '';
  const passwordHint =
    visibility === 'password'
      ? String(body.password_hint ?? current.password_hint ?? '').trim().slice(0, 80)
      : '';

  if (visibility === 'password' && !accessPassword) {
    return NextResponse.json({ error: '已选择加密文章，请设置一个访问密码' }, { status: 400 });
  }

  let slug = String(body.slug ?? current.slug).trim();
  if (!slug) {
    slug = slugify(title);
  } else if (slug !== String(current.slug) && /[\s/\\?#%]/.test(slug)) {
    slug = slugify(slug);
  }
  const dup = db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').get(slug, postId);
  if (dup) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const contentHtml =
    body.content_html !== undefined
      ? sanitizeRichHtml(String(body.content_html))
      : String(current.content_html || '');
  const contentText = extractPlainText(contentHtml);
  const excerpt =
    body.excerpt !== undefined
      ? String(body.excerpt).trim() || contentText.slice(0, 140)
      : String(current.excerpt || '');
  const coverImage =
    body.cover_image !== undefined ? String(body.cover_image).trim() : String(current.cover_image || '');
  const categoryId =
    body.category_id !== undefined
      ? body.category_id
        ? Number(body.category_id)
        : null
      : (current.category_id as number | null);

  let tagsJson = String(current.tags || '[]');
  if (body.tags !== undefined) {
    const tags = Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10)
      : String(body.tags || '')
          .split(/[,，、]/)
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 10);
    tagsJson = JSON.stringify(tags);
  }

  const status =
    body.status !== undefined
      ? body.status === 'published'
        ? 'published'
        : 'draft'
      : String(current.status);
  const isPinned = body.is_pinned !== undefined ? (body.is_pinned ? 1 : 0) : Number(current.is_pinned);
  const hasVideo = detectHasVideo(contentHtml) ? 1 : 0;
  const nowIso = new Date().toISOString();

  let publishedAt = String(current.published_at);
  if (body.published_at) {
    const parsedDate = new Date(String(body.published_at));
    if (!Number.isNaN(parsedDate.getTime())) {
      publishedAt = parsedDate.toISOString();
    }
  } else if (status === 'published' && current.status === 'draft') {
    publishedAt = nowIso;
  }

  db.prepare(`
    UPDATE posts SET
      title = ?, slug = ?, excerpt = ?, cover_image = ?, content_html = ?, content_text = ?,
      category_id = ?, tags = ?, status = ?, visibility = ?, access_password = ?, password_hint = ?,
      is_pinned = ?, has_video = ?, published_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    title,
    slug,
    excerpt,
    coverImage,
    contentHtml,
    contentText,
    categoryId,
    tagsJson,
    status,
    visibility,
    accessPassword,
    passwordHint,
    isPinned,
    hasVideo,
    publishedAt,
    nowIso,
    postId
  );

  const updated = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as Record<string, unknown>;
  return NextResponse.json({ post: parsePostRow(updated, false) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const { id } = await context.params;
  const db = getDb();
  db.prepare('DELETE FROM posts WHERE id = ?').run(Number(id));
  return NextResponse.json({ ok: true });
}
