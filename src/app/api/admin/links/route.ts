import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getFriendLinks } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  return NextResponse.json({ links: getFriendLinks(false) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim();
  let url = String(body?.url || '').trim();
  if (!name || !url) {
    return NextResponse.json({ error: '请填写友站名称和网址' }, { status: 400 });
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  const description = String(body?.description || '').trim();
  const icon = String(body?.icon || '').trim();
  const sortOrder = Number(body?.sort_order || 0);
  const isActive = body?.is_active === false || body?.is_active === 0 ? 0 : 1;
  const nowIso = new Date().toISOString();

  const db = getDb();
  const res = db
    .prepare(`
      INSERT INTO friend_links (name, url, description, icon, sort_order, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(name, url, description, icon, sortOrder, isActive, nowIso);

  return NextResponse.json({ id: Number(res.lastInsertRowid), ok: true }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const name = String(body?.name || '').trim();
  let url = String(body?.url || '').trim();
  if (!id || !name || !url) {
    return NextResponse.json({ error: '请填写友站名称和网址' }, { status: 400 });
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }

  const db = getDb();
  db.prepare(`
    UPDATE friend_links SET name = ?, url = ?, description = ?, icon = ?, sort_order = ?, is_active = ?
    WHERE id = ?
  `).run(
    name,
    url,
    String(body?.description || '').trim(),
    String(body?.icon || '').trim(),
    Number(body?.sort_order || 0),
    body?.is_active === false || body?.is_active === 0 ? 0 : 1,
    id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: '缺少 ID' }, { status: 400 });

  const db = getDb();
  db.prepare('DELETE FROM friend_links WHERE id = ?').run(id);
  return NextResponse.json({ ok: true });
}
