import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getCategoriesWithCount, getDb } from '@/lib/db';
import { slugify } from '@/lib/html';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  return NextResponse.json({ categories: getCategoriesWithCount(false) });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = String(body?.name || '').trim();
  if (!name) return NextResponse.json({ error: '请填写栏目名称' }, { status: 400 });

  const slug = slugify(String(body?.slug || name));
  const description = String(body?.description || '').trim();
  const sortOrder = Number(body?.sort_order || 0);

  const db = getDb();
  try {
    const res = db
      .prepare('INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)')
      .run(name, slug, description, sortOrder);
    return NextResponse.json(
      { category: { id: Number(res.lastInsertRowid), name, slug, description, sort_order: sortOrder } },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: '该栏目名称或别名已存在' }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const id = Number(body?.id);
  const name = String(body?.name || '').trim();
  if (!id || !name) return NextResponse.json({ error: '参数不完整' }, { status: 400 });

  const description = String(body?.description || '').trim();
  const sortOrder = Number(body?.sort_order || 0);

  const db = getDb();
  db.prepare('UPDATE categories SET name = ?, description = ?, sort_order = ? WHERE id = ?').run(
    name,
    description,
    sortOrder,
    id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: '缺少栏目 ID' }, { status: 400 });

  const db = getDb();
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return NextResponse.json({ ok: true });
}
