import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getSiteSettings } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const db = getDb();
  const comments = db
    .prepare(`
      SELECT cm.*, p.title as post_title, p.slug as post_slug
      FROM comments cm
      LEFT JOIN posts p ON p.id = cm.post_id
      ORDER BY CASE WHEN cm.status = 'pending' THEN 0 ELSE 1 END, cm.created_at DESC
    `)
    .all();

  return NextResponse.json({ comments });
}

// Admin official reply to a comment
export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const postId = Number(body?.post_id);
  const parentId = body?.parent_id ? Number(body.parent_id) : null;
  const content = String(body?.content || '').trim();
  if (!postId || !content) {
    return NextResponse.json({ error: '请填写回复内容' }, { status: 400 });
  }

  const settings = getSiteSettings();
  const db = getDb();
  const nowIso = new Date().toISOString();

  // If replying to a pending comment, also approve the parent automatically
  if (parentId) {
    db.prepare("UPDATE comments SET status = 'approved' WHERE id = ?").run(parentId);
  }

  const res = db
    .prepare(`
      INSERT INTO comments (post_id, parent_id, author_name, author_email, content, is_admin_reply, status, created_at)
      VALUES (?, ?, ?, '', ?, 1, 'approved', ?)
    `)
    .run(postId, parentId, settings.blogger_name || '博主', content, nowIso);

  return NextResponse.json({ id: Number(res.lastInsertRowid), ok: true }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const status = body?.status === 'pending' ? 'pending' : 'approved';
  if (!id) return NextResponse.json({ error: '缺少评论 ID' }, { status: 400 });

  const db = getDb();
  db.prepare('UPDATE comments SET status = ? WHERE id = ?').run(status, id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: '缺少评论 ID' }, { status: 400 });

  const db = getDb();
  db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  return NextResponse.json({ ok: true });
}
