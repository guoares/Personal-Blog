import { NextRequest, NextResponse } from 'next/server';
import { getDb, parsePostRow } from '@/lib/db';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const db = getDb();
  const like = `%${q}%`;
  const nowIso = new Date().toISOString();
  const rows = db
    .prepare(`
      SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.tags, p.has_video,
             p.visibility, p.published_at, p.views, p.likes, c.name as category_name
      FROM posts p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'published'
        AND p.published_at <= ?
        AND p.visibility != 'private'
        AND (
          (p.visibility = 'public' AND (p.title LIKE ? OR p.excerpt LIKE ? OR p.content_text LIKE ? OR p.tags LIKE ?))
          OR (p.visibility = 'password' AND (p.title LIKE ? OR p.tags LIKE ?))
        )
      ORDER BY p.is_pinned DESC, p.published_at DESC
      LIMIT 20
    `)
    .all(nowIso, like, like, like, like, like, like) as Record<string, unknown>[];

  const results = rows.map((r) => {
    const p = parsePostRow(r, true);
    if (p.visibility === 'password') {
      p.excerpt = '本文已设置密码保护，点击输入密码即可阅读。';
    }
    return p;
  });

  return NextResponse.json({ results });
}
