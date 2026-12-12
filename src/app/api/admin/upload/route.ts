import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getMediaFiles, getUploadsDir } from '@/lib/db';

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200MB

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  return NextResponse.json({ files: getMediaFiles() });
}

export async function POST(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: '未收到上传文件' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: '请选择要上传的图片或视频文件' }, { status: 400 });
  }

  const originalName = file.name || 'upload';
  let ext = path.extname(originalName).toLowerCase();
  if (!ext && file.type) {
    if (file.type === 'image/png') ext = '.png';
    else if (file.type === 'image/jpeg') ext = '.jpg';
    else if (file.type === 'image/webp') ext = '.webp';
    else if (file.type === 'image/gif') ext = '.gif';
    else if (file.type === 'video/mp4') ext = '.mp4';
    else if (file.type === 'video/webm') ext = '.webm';
    else if (file.type === 'video/quicktime') ext = '.mov';
  }

  const isImage = ALLOWED_IMAGE_EXT.has(ext);
  const isVideo = ALLOWED_VIDEO_EXT.has(ext);
  if (!isImage && !isVideo) {
    return NextResponse.json(
      { error: '仅支持常见图片（JPG/PNG/WebP/GIF）或视频（MP4/WebM/MOV）格式' },
      { status: 400 }
    );
  }

  const maxSize = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxSize) {
    return NextResponse.json(
      { error: isVideo ? '视频文件不能超过 200MB' : '图片文件不能超过 25MB' },
      { status: 400 }
    );
  }

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const subDir = path.join(getUploadsDir(), ym);
  if (!fs.existsSync(subDir)) {
    fs.mkdirSync(subDir, { recursive: true });
  }

  const uniqueName = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const targetPath = path.join(subDir, uniqueName);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(targetPath, buffer);

  const publicUrl = `/uploads/${ym}/${uniqueName}`;
  const mediaType = isVideo ? 'video' : 'image';
  const db = getDb();
  const res = db
    .prepare(`
      INSERT INTO media_files (filename, original_name, mime_type, media_type, size, url, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      `${ym}/${uniqueName}`,
      originalName,
      file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
      mediaType,
      file.size,
      publicUrl,
      now.toISOString()
    );

  return NextResponse.json(
    {
      id: Number(res.lastInsertRowid),
      url: publicUrl,
      media_type: mediaType,
      original_name: originalName,
      size: file.size,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!id) return NextResponse.json({ error: '缺少文件 ID' }, { status: 400 });

  const db = getDb();
  const row = db.prepare('SELECT filename FROM media_files WHERE id = ?').get(id) as
    | { filename: string }
    | undefined;
  if (row) {
    const uploadsDir = path.resolve(getUploadsDir());
    const target = path.resolve(uploadsDir, row.filename);
    if (target.startsWith(uploadsDir + path.sep) && fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
    db.prepare('DELETE FROM media_files WHERE id = ?').run(id);
  }
  return NextResponse.json({ ok: true });
}
