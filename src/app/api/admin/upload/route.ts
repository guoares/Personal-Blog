import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getMediaFiles, getUploadsDir } from '@/lib/db';
import { enqueueVideoCompression } from '@/lib/video';

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_VIDEO_BYTES = 300 * 1024 * 1024; // 300MB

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
      { error: isVideo ? '视频文件不能超过 300MB' : '图片文件不能超过 25MB' },
      { status: 400 }
    );
  }

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const subDir = path.join(getUploadsDir(), ym);
  if (!fs.existsSync(subDir)) {
    fs.mkdirSync(subDir, { recursive: true });
  }

  // Stream file directly to disk to keep VPS memory flat
  const prefix = isVideo ? 'raw-' : '';
  const uniqueName = `${prefix}${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}${ext}`;
  const targetPath = path.join(subDir, uniqueName);
  const nodeStream = Readable.fromWeb(file.stream() as unknown as import('stream/web').ReadableStream);
  await pipeline(nodeStream, fs.createWriteStream(targetPath));

  if (isVideo) {
    const job = enqueueVideoCompression({
      rawPath: targetPath,
      ym,
      originalName,
      mimeType: file.type || 'video/mp4',
      originalSize: file.size,
    });
    return NextResponse.json(
      {
        processing: true,
        job_id: job.id,
        media_type: 'video',
        original_size: file.size,
      },
      { status: 202 }
    );
  }

  const publicUrl = `/uploads/${ym}/${uniqueName}`;
  const db = getDb();
  const res = db
    .prepare(`
      INSERT INTO media_files (filename, original_name, mime_type, media_type, size, url, created_at)
      VALUES (?, ?, ?, 'image', ?, ?, ?)
    `)
    .run(
      `${ym}/${uniqueName}`,
      originalName,
      file.type || 'image/jpeg',
      file.size,
      publicUrl,
      now.toISOString()
    );

  return NextResponse.json(
    {
      id: Number(res.lastInsertRowid),
      url: publicUrl,
      media_type: 'image',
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
