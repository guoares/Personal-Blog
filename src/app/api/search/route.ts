import { NextRequest, NextResponse } from 'next/server';
import { getDb, parsePostRow } from '@/lib/db';

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').trim();
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const db = getDb();
  const like = `%${q}%`;
  const rows = db
    .prepare(`
      SELECT p.id, p.title, p.slug, p.excerpt, p.cover_image, p.tags, p.has_video,
             p.published_at, p.views, p.likes, c.name as category_name
      FROM posts p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'published'
        AND (p.title LIKE ? OR p.excerpt LIKE ? OR p.content_text LIKE ? OR p.tags LIKE ?)
      ORDER BY p.is_pinned DESC, p.published_at DESC
      LIMIT 20
    `)
    .all(like, like, like, like) as Record<string, unknown>[];

  return NextResponse.json({ results: rows.map(parsePostRow) });
}
