import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { checkRateLimit } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const db = getDb();
  const nowIso = new Date().toISOString();
  const post = db
    .prepare("SELECT id, views FROM posts WHERE slug = ? AND status = 'published' AND published_at <= ? AND visibility != 'private'")
    .get(slug, nowIso) as { id: number; views: number } | undefined;

  if (!post) {
    return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  }

  // Soft rate-limit per IP per post (1 view per 30 minutes)
  const allowed = checkRateLimit(`view:${ip}:${post.id}`, 1, 1000 * 60 * 30);
  if (allowed) {
    db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(post.id);
    return NextResponse.json({ views: post.views + 1 });
  }
  return NextResponse.json({ views: post.views });
}
