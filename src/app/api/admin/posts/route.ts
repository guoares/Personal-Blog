import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, parsePostRow } from '@/lib/db';
import { detectHasVideo, extractPlainText, sanitizeRichHtml, slugify } from '@/lib/html';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const status = req.nextUrl.searchParams.get('status') || '';
  const db = getDb();
  const where = status === 'draft' || status === 'published' ? 'WHERE p.status = ?' : '';
  const params = where ? [status] : [];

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

  return NextResponse.json({ posts: rows.map(parsePostRow) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: '请求格式错误' }, { status: 400 });

  const title = String(body.title || '').trim();
  if (!title) return NextResponse.json({ error: '请填写文章标题' }, { status: 400 });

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
  const publishedAt = body.published_at ? new Date(String(body.published_at)).toISOString() : nowIso;

  const result = db
    .prepare(`
      INSERT INTO posts (
        title, slug, excerpt, cover_image, content_html, content_text,
        category_id, tags, status, is_pinned, has_video, views, likes,
        published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)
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
      isPinned,
      hasVideo,
      publishedAt,
      nowIso,
      nowIso
    );

  const created = db
    .prepare('SELECT * FROM posts WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as Record<string, unknown>;

  return NextResponse.json({ post: parsePostRow(created) }, { status: 201 });
}
