import archiver from 'archiver';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { getAdminSiteSettings, getDb, getUploadsDir } from './db';

export async function buildBackupZipToTemp(): Promise<{ zipPath: string; filename: string; size: number }> {
  const db = getDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `personal-blog-backup-${stamp}.zip`;
  const snapshotPath = path.join(os.tmpdir(), `blog-snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.db`);
  const zipPath = path.join(os.tmpdir(), filename);

  try {
    const escapedPath = snapshotPath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}'`);

    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 6 } });

      output.on('close', () => resolve());
      output.on('error', reject);
      archive.on('error', reject);

      archive.pipe(output);
      archive.file(snapshotPath, { name: 'data/blog.db' });

      const uploadsDir = getUploadsDir();
      if (fs.existsSync(uploadsDir)) {
        archive.directory(uploadsDir, 'data/uploads');
      }
      archive.finalize();
    });
  } catch (err) {
    if (fs.existsSync(zipPath)) {
      try {
        fs.unlinkSync(zipPath);
      } catch {
        // ignore
      }
    }
    throw err;
  } finally {
    try {
      if (fs.existsSync(snapshotPath)) fs.unlinkSync(snapshotPath);
    } catch {
      // ignore cleanup error
    }
  }

  const size = fs.statSync(zipPath).size;
  return { zipPath, filename, size };
}

export async function runWebDavCloudBackup(override?: {
  url?: string;
  username?: string;
  password?: string;
  keepCount?: number;
}): Promise<{ ok: boolean; filename?: string; size?: number; message: string }> {
  const settings = getAdminSiteSettings();
  const rawUrl = (override?.url ?? settings.webdav_url ?? '').trim();
  const username = (override?.username ?? settings.webdav_username ?? '').trim();
  const password = (override?.password ?? settings.webdav_password ?? '').trim();
  const keepCount = Math.max(1, Number(override?.keepCount ?? settings.webdav_keep_count) || 7);

  if (!rawUrl || !username || !password) {
    return { ok: false, message: '请先填写完整的 WebDAV 地址、账号和密码' };
  }

  const baseUrl = rawUrl.replace(/\/+$/, '');
  const authHeader = `Basic ${Buffer.from(`${username}:${password}`, 'utf8').toString('base64')}`;

  let zipPath = '';
  const db = getDb();
  const nowIso = new Date().toISOString();

  try {
    // Ensure target folder exists (ignore 405 Method Not Allowed if already exists)
    await fetch(`${baseUrl}/`, {
      method: 'MKCOL',
      headers: { Authorization: authHeader },
      signal: AbortSignal.timeout(15000),
    }).catch(() => {});

    const built = await buildBackupZipToTemp();
    zipPath = built.zipPath;

    const targetUrl = `${baseUrl}/${built.filename}`;
    // Stream ZIP directly from disk so VPS RAM stays flat even with hundreds of MB of videos
    const fileStream = fs.createReadStream(zipPath);
    const webBody = Readable.toWeb(fileStream) as unknown as BodyInit;
    const putInit: RequestInit & { duplex: 'half' } = {
      method: 'PUT',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/zip',
        'Content-Length': String(built.size),
      },
      body: webBody,
      duplex: 'half',
      signal: AbortSignal.timeout(300000),
    };
    const putRes = await fetch(targetUrl, putInit);

    if (!putRes.ok && putRes.status !== 201 && putRes.status !== 204) {
      const msg = `云端上传失败（HTTP ${putRes.status}），请检查 WebDAV 地址和权限`;
      db.prepare('UPDATE site_settings SET webdav_last_backup_at = ?, webdav_last_status = ? WHERE id = 1').run(
        nowIso,
        msg
      );
      return { ok: false, message: msg };
    }

    // Best-effort retention cleanup via PROPFIND
    try {
      const propRes = await fetch(`${baseUrl}/`, {
        method: 'PROPFIND',
        headers: {
          Authorization: authHeader,
          Depth: '1',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (propRes.ok) {
        const xml = await propRes.text();
        const matches = Array.from(
          new Set(xml.match(/personal-blog-backup-[0-9T-]+\.zip/g) || [])
        ).sort((a, b) => b.localeCompare(a));

        const stale = matches.slice(keepCount);
        for (const oldName of stale) {
          await fetch(`${baseUrl}/${oldName}`, {
            method: 'DELETE',
            headers: { Authorization: authHeader },
            signal: AbortSignal.timeout(10000),
          }).catch(() => {});
        }
      }
    } catch {
      // ignore retention listing failure on restricted WebDAV providers
    }

    const sizeMB = (built.size / (1024 * 1024)).toFixed(2);
    const successMsg = `备份成功（${built.filename}，${sizeMB} MB）`;
    db.prepare('UPDATE site_settings SET webdav_last_backup_at = ?, webdav_last_status = ? WHERE id = 1').run(
      nowIso,
      successMsg
    );

    return { ok: true, filename: built.filename, size: built.size, message: successMsg };
  } catch (err) {
    const msg = `云端备份异常：${err instanceof Error ? err.message : String(err)}`;
    db.prepare('UPDATE site_settings SET webdav_last_backup_at = ?, webdav_last_status = ? WHERE id = 1').run(
      nowIso,
      msg
    );
    return { ok: false, message: msg };
  } finally {
    if (zipPath && fs.existsSync(zipPath)) {
      try {
        fs.unlinkSync(zipPath);
      } catch {
        // ignore
      }
    }
  }
}
