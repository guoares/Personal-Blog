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
    .prepare("SELECT id, likes FROM posts WHERE slug = ? AND status = 'published' AND published_at <= ? AND visibility != 'private'")
    .get(slug, nowIso) as { id: number; likes: number } | undefined;

  if (!post) {
    return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  }

  if (!checkRateLimit(`like:${ip}:${post.id}`, 5, 1000 * 60 * 60)) {
    return NextResponse.json({ likes: post.likes, alreadyLiked: true });
  }

  db.prepare('UPDATE posts SET likes = likes + 1 WHERE id = ?').run(post.id);
  return NextResponse.json({ likes: post.likes + 1 });
}
