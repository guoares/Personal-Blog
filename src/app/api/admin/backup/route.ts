import archiver from 'archiver';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { PassThrough, Readable } from 'stream';
import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getDb, getUploadsDir } from '@/lib/db';

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const db = getDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const snapshotPath = path.join(os.tmpdir(), `blog-snapshot-${Date.now()}.db`);

  // Safe hot consistent backup via VACUUM INTO
  const escapedPath = snapshotPath.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escapedPath}'`);

  const pass = new PassThrough();
  const archive = archiver('zip', { zlib: { level: 6 } });

  const cleanupSnapshot = () => {
    try {
      if (fs.existsSync(snapshotPath)) fs.unlinkSync(snapshotPath);
    } catch {
      // ignore cleanup errors
    }
  };

  archive.on('error', (err) => {
    cleanupSnapshot();
    pass.destroy(err);
  });
  archive.on('end', cleanupSnapshot);
  pass.on('close', cleanupSnapshot);

  archive.pipe(pass);
  archive.file(snapshotPath, { name: 'data/blog.db' });

  const uploadsDir = getUploadsDir();
  if (fs.existsSync(uploadsDir)) {
    archive.directory(uploadsDir, 'data/uploads');
  }

  archive.finalize();

  const webStream = Readable.toWeb(pass) as ReadableStream;
  return new NextResponse(webStream, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="personal-blog-backup-${stamp}.zip"`,
      'Cache-Control': 'no-store',
    },
  });
}
