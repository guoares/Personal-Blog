import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getAnalyticsSummary, getDb } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: '未登录' }, { status: 401 });
  }

  const db = getDb();
  const nowIso = new Date().toISOString();
  const postStats = db
    .prepare(`
      SELECT
        COUNT(*) as total_posts,
        SUM(CASE WHEN status = 'published' AND published_at <= ? THEN 1 ELSE 0 END) as published_posts,
        SUM(CASE WHEN status = 'published' AND published_at > ? THEN 1 ELSE 0 END) as scheduled_posts,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft_posts,
        SUM(CASE WHEN visibility IN ('private', 'password') THEN 1 ELSE 0 END) as protected_posts,
        COALESCE(SUM(views), 0) as total_views,
        COALESCE(SUM(likes), 0) as total_likes
      FROM posts
    `)
    .get(nowIso, nowIso) as Record<string, number>;

  const commentStats = db
    .prepare(`
      SELECT
        COUNT(*) as total_comments,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_comments
      FROM comments
    `)
    .get() as Record<string, number>;

  const galleryCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_items').get() as { c: number }).c;
  const linkCount = (db.prepare('SELECT COUNT(*) as c FROM friend_links').get() as { c: number }).c;

  const recentComments = db
    .prepare(`
      SELECT cm.*, p.title as post_title, p.slug as post_slug
      FROM comments cm
      LEFT JOIN posts p ON p.id = cm.post_id
      ORDER BY cm.created_at DESC LIMIT 6
    `)
    .all();

  const recentPosts = db
    .prepare(`
      SELECT id, title, slug, status, visibility, is_pinned, has_video, views, likes, published_at, updated_at
      FROM posts
      ORDER BY updated_at DESC LIMIT 6
    `)
    .all();

  const analytics = getAnalyticsSummary();

  return NextResponse.json({
    stats: {
      total_posts: postStats.total_posts || 0,
      published_posts: postStats.published_posts || 0,
      scheduled_posts: postStats.scheduled_posts || 0,
      draft_posts: postStats.draft_posts || 0,
      protected_posts: postStats.protected_posts || 0,
      total_views: postStats.total_views || 0,
      total_likes: postStats.total_likes || 0,
      total_comments: commentStats.total_comments || 0,
      pending_comments: commentStats.pending_comments || 0,
      gallery_count: galleryCount,
      link_count: linkCount,
    },
    analytics,
    recentComments,
    recentPosts,
  });
}
