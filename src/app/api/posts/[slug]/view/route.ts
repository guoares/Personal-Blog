import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { checkRateLimit, getAdminSession, isPostUnlocked } from '@/lib/auth';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    // keep raw
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const db = getDb();
  const nowIso = new Date().toISOString();
  const post = db
    .prepare("SELECT id, views, visibility, access_password FROM posts WHERE slug = ? AND status = 'published' AND published_at <= ? AND visibility != 'private'")
    .get(decodedSlug, nowIso) as { id: number; views: number; visibility: string; access_password: string } | undefined;

  if (!post) {
    return NextResponse.json({ error: '文章不存在' }, { status: 404 });
  }

  if (post.visibility === 'password') {
    const admin = await getAdminSession();
    const unlocked = await isPostUnlocked(post.id, post.access_password || '');
    if (!admin && !unlocked) {
      return NextResponse.json({ error: '文章已加密' }, { status: 403 });
    }
  }

  // Soft rate-limit per IP per post (1 view per 30 minutes)
  const allowed = checkRateLimit(`view:${ip}:${post.id}`, 1, 1000 * 60 * 30);
  if (allowed) {
    db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(post.id);
    return NextResponse.json({ views: post.views + 1 });
  }
  return NextResponse.json({ views: post.views });
}

