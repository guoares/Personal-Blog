import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, parsePostRow } from '@/lib/db';
import { detectHasVideo, extractPlainText, sanitizeRichHtml, slugify } from '@/lib/html';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const status = req.nextUrl.searchParams.get('status') || '';
  const db = getDb();
  const nowIso = new Date().toISOString();
  let where = '';
  const params: unknown[] = [];

  if (status === 'draft') {
    where = "WHERE p.status = 'draft'";
  } else if (status === 'scheduled') {
    where = "WHERE p.status = 'published' AND p.published_at > ?";
    params.push(nowIso);
  } else if (status === 'published') {
    where = "WHERE p.status = 'published' AND p.published_at <= ?";
    params.push(nowIso);
  } else if (status === 'private') {
    where = "WHERE p.visibility IN ('private', 'password')";
  }

  const rows = db
    .prepare(`
      SELECT p.*, c.name as category_name, c.slug as category_slug,
             (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id) as comment_count
      FROM posts p
      LEFT JOIN categories c ON c.id = p.category_id
      ${where}
      ORDER BY p.is_pinned DESC, p.updated_at DESC, p.id DESC
    `)
    .all(...params) as Record<string, unknown>[];

  return NextResponse.json({ posts: rows.map((r) => parsePostRow(r, true)) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: '请求格式错误' }, { status: 400 });

  const title = String(body.title || '').trim();
  if (!title) return NextResponse.json({ error: '请填写文章标题' }, { status: 400 });

  const visibility =
    body.visibility === 'private' || body.visibility === 'password' ? body.visibility : 'public';
  const accessPassword = visibility === 'password' ? String(body.access_password || '').trim().slice(0, 64) : '';
  const passwordHint = visibility === 'password' ? String(body.password_hint || '').trim().slice(0, 80) : '';

  if (visibility === 'password' && !accessPassword) {
    return NextResponse.json({ error: '已选择加密文章，请设置一个访问密码' }, { status: 400 });
  }

  const db = getDb();
  let slug = slugify(String(body.slug || title));
  const existing = db.prepare('SELECT id FROM posts WHERE slug = ?').get(slug);
  if (existing) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const contentHtml = sanitizeRichHtml(String(body.content_html || ''));
  const contentText = extractPlainText(contentHtml);
  const excerpt = String(body.excerpt || '').trim() || contentText.slice(0, 140);
  const coverImage = String(body.cover_image || '').trim();
  const categoryId = body.category_id ? Number(body.category_id) : null;
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10)
    : String(body.tags || '')
        .split(/[,，、]/)
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 10);
  const status = body.status === 'published' ? 'published' : 'draft';
  const isPinned = body.is_pinned ? 1 : 0;
  const hasVideo = detectHasVideo(contentHtml) ? 1 : 0;
  const nowIso = new Date().toISOString();

  let publishedAt = nowIso;
  if (body.published_at) {
    const parsedDate = new Date(String(body.published_at));
    if (!Number.isNaN(parsedDate.getTime())) {
      publishedAt = parsedDate.toISOString();
    }
  }

  const result = db
    .prepare(`
      INSERT INTO posts (
        title, slug, excerpt, cover_image, content_html, content_text,
        category_id, tags, status, visibility, access_password, password_hint,
        is_pinned, has_video, views, likes,
        published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
    `)
    .run(
      title,
      slug,
      excerpt,
      coverImage,
      contentHtml,
      contentText,
      categoryId,
      JSON.stringify(tags),
      status,
      visibility,
      accessPassword,
      passwordHint,
      isPinned,
      hasVideo,
      publishedAt,
      nowIso,
      nowIso
    );

  const created = db
    .prepare('SELECT * FROM posts WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  return NextResponse.json({ post: parsePostRow(created, false) }, { status: 201 });
}
