import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getGalleryItems } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  return NextResponse.json({ items: getGalleryItems() });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const title = String(body?.title || '').trim();
  const mediaUrl = String(body?.media_url || '').trim();
  if (!title || !mediaUrl) {
    return NextResponse.json({ error: '请填写作品标题并上传图片或视频' }, { status: 400 });
  }

  const mediaType = body?.media_type === 'video' ? 'video' : 'image';
  const posterUrl = String(body?.poster_url || '').trim();
  const description = String(body?.description || '').trim();
  const category = String(body?.category || '光影记录').trim();
  const externalUrl = String(body?.external_url || '').trim();
  const sortOrder = Number(body?.sort_order || 0);
  const nowIso = new Date().toISOString();

  const db = getDb();
  const res = db
    .prepare(`
      INSERT INTO gallery_items (title, description, media_type, media_url, poster_url, category, external_url, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(title, description, mediaType, mediaUrl, posterUrl, category, externalUrl, sortOrder, nowIso);

  return NextResponse.json({ id: Number(res.lastInsertRowid), ok: true }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  if (!id) return NextResponse.json({ error: '缺少 ID' }, { status: 400 });

  const db = getDb();
  db.prepare(`
    UPDATE gallery_items SET
      title = ?, description = ?, media_type = ?, media_url = ?, poster_url = ?, category = ?, external_url = ?, sort_order = ?
    WHERE id = ?
  `).run(
    String(body?.title || '').trim(),
    String(body?.description || '').trim(),
    body?.media_type === 'video' ? 'video' : 'image',
    String(body?.media_url || '').trim(),
    String(body?.poster_url || '').trim(),
    String(body?.category || '光影记录').trim(),
    String(body?.external_url || '').trim(),
    Number(body?.sort_order || 0),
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
  db.prepare('DELETE FROM gallery_items WHERE id = ?').run(id);
  return NextResponse.json({ ok: true });
}
