import { execFile, spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { getDb, getUploadsDir } from './db';

const execFileAsync = promisify(execFile);

export interface VideoJob {
  id: string;
  status: 'queued' | 'processing' | 'done' | 'error';
  progress: number;
  originalSize: number;
  compressedSize?: number;
  url?: string;
  posterUrl?: string;
  mediaId?: number;
  error?: string;
  createdAt: number;
}

interface ProbeInfo {
  duration: number;
  width: number;
  height: number;
  codec: string;
  pixFmt: string;
  bitRate: number;
  fps: number;
}

const globalForVideo = globalThis as unknown as {
  __videoCompressJobs?: Map<string, VideoJob>;
  __videoQueue?: Promise<void>;
};

function getJobMap(): Map<string, VideoJob> {
  if (!globalForVideo.__videoCompressJobs) {
    globalForVideo.__videoCompressJobs = new Map<string, VideoJob>();
  }
  // Clean up finished jobs older than 1 hour
  const cutoff = Date.now() - 1000 * 60 * 60;
  for (const [k, v] of globalForVideo.__videoCompressJobs.entries()) {
    if ((v.status === 'done' || v.status === 'error') && v.createdAt < cutoff) {
      globalForVideo.__videoCompressJobs.delete(k);
    }
  }
  return globalForVideo.__videoCompressJobs;
}

export function getVideoJob(jobId: string): VideoJob | undefined {
  return getJobMap().get(jobId);
}

async function probeVideo(filePath: string): Promise<ProbeInfo> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);
  const parsed = JSON.parse(stdout || '{}') as {
    format?: { duration?: string; bit_rate?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      pix_fmt?: string;
      bit_rate?: string;
      r_frame_rate?: string;
      avg_frame_rate?: string;
      duration?: string;
    }>;
  };

  const vStream = (parsed.streams || []).find((s) => s.codec_type === 'video');
  const duration =
    Number(parsed.format?.duration || vStream?.duration || 0) || 0;
  const bitRate =
    Number(vStream?.bit_rate || parsed.format?.bit_rate || 0) || 0;
  const width = Number(vStream?.width || 0) || 0;
  const height = Number(vStream?.height || 0) || 0;
  const codec = String(vStream?.codec_name || '').toLowerCase();
  const pixFmt = String(vStream?.pix_fmt || '').toLowerCase();

  let fps = 30;
  const rateStr = vStream?.avg_frame_rate || vStream?.r_frame_rate || '';
  if (rateStr.includes('/')) {
    const [num, den] = rateStr.split('/').map(Number);
    if (den > 0 && num > 0) fps = num / den;
  }

  return { duration, width, height, codec, pixFmt, bitRate, fps };
}

function runFfmpegWithProgress(
  args: string[],
  durationSec: number,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const spawnNice = (useNice: boolean) => {
      const cmd = useNice ? 'nice' : 'ffmpeg';
      const finalArgs = useNice ? ['-n', '10', 'ffmpeg', ...args] : args;
      const proc = spawn(cmd, finalArgs, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stderrTail = '';
      let buffer = '';

      proc.stdout.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.startsWith('out_time_us=') && durationSec > 0) {
            const us = Number(line.slice('out_time_us='.length).trim());
            if (!Number.isNaN(us) && us >= 0) {
              const ratio = Math.min(1, us / (durationSec * 1_000_000));
              const pct = Math.min(92, Math.max(6, Math.round(6 + ratio * 86)));
              onProgress(pct);
            }
          }
        }
      });

      proc.stderr.on('data', (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString()).slice(-2000);
      });

      proc.on('error', (err) => {
        if (useNice) {
          spawnNice(false);
        } else {
          reject(err);
        }
      });

      proc.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`ffmpeg exited with code ${code}: ${stderrTail}`));
        }
      });
    };

    spawnNice(true);
  });
}

async function extractPoster(videoPath: string, posterPath: string, duration: number): Promise<boolean> {
  const tryTimes = duration >= 0.8 ? ['0.5', '0'] : ['0'];
  for (const t of tryTimes) {
    try {
      await execFileAsync('ffmpeg', [
        '-y',
        '-ss', t,
        '-i', videoPath,
        '-vframes', '1',
        '-vf', "scale='min(1280,iw)':-2",
        '-q:v', '4',
        posterPath,
      ]);
      if (fs.existsSync(posterPath) && fs.statSync(posterPath).size > 0) {
        return true;
      }
    } catch {
      // try fallback timestamp
    }
  }
  return false;
}

async function runCompressionPipeline(
  job: VideoJob,
  rawPath: string,
  ym: string,
  originalName: string,
  mimeType: string
) {
  job.status = 'processing';
  job.progress = 5;

  const uploadsDir = getUploadsDir();
  const subDir = path.join(uploadsDir, ym);
  if (!fs.existsSync(subDir)) {
    fs.mkdirSync(subDir, { recursive: true });
  }

  const baseName = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const outMp4Path = path.join(subDir, `${baseName}.mp4`);
  const posterPath = path.join(subDir, `${baseName}-poster.jpg`);
  const rawExt = path.extname(rawPath).toLowerCase();

  let finalRelative = '';
  let finalPublicUrl = '';
  let finalSize = job.originalSize;
  let finalMime = 'video/mp4';
  let posterUrl = '';

  try {
    const info = await probeVideo(rawPath);
    const maxDim = Math.max(info.width, info.height);
    const alreadyOptimal =
      rawExt === '.mp4' &&
      info.codec === 'h264' &&
      info.pixFmt === 'yuv420p' &&
      maxDim > 0 &&
      maxDim <= 1920 &&
      info.bitRate > 0 &&
      info.bitRate <= 2_800_000;

    if (alreadyOptimal) {
      job.progress = 40;
      await execFileAsync('ffmpeg', [
        '-y',
        '-i', rawPath,
        '-map', '0:v:0',
        '-map', '0:a?',
        '-sn',
        '-dn',
        '-c', 'copy',
        '-movflags', '+faststart',
        outMp4Path,
      ]);
      job.progress = 92;
    } else {
      const args = [
        '-y',
        '-i', rawPath,
        '-map', '0:v:0',
        '-map', '0:a?',
        '-sn',
        '-dn',
        '-vf',
        "scale='if(gte(iw,ih),min(1920,iw),-2)':'if(gte(iw,ih),-2,min(1920,ih))',scale=trunc(iw/2)*2:trunc(ih/2)*2",
      ];
      if (info.fps > 31) {
        args.push('-r', '30');
      }
      args.push(
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '23',
        '-maxrate', '3500k',
        '-bufsize', '7000k',
        '-profile:v', 'high',
        '-level', '4.1',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ac', '2',
        '-movflags', '+faststart',
        '-threads', '1',
        '-progress', 'pipe:1',
        '-nostats',
        outMp4Path
      );

      await runFfmpegWithProgress(args, info.duration, (pct) => {
        job.progress = pct;
      });
    }

    // Never return a file larger than original if original was already playable H.264/yuv420p MP4
    if (
      fs.existsSync(outMp4Path) &&
      rawExt === '.mp4' &&
      info.codec === 'h264' &&
      info.pixFmt === 'yuv420p' &&
      fs.statSync(outMp4Path).size >= job.originalSize
    ) {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i', rawPath,
        '-map', '0:v:0',
        '-map', '0:a?',
        '-sn',
        '-dn',
        '-c', 'copy',
        '-movflags', '+faststart',
        outMp4Path,
      ]);
    }

    if (fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 0) {
      job.progress = 95;
      const posterOk = await extractPoster(outMp4Path, posterPath, info.duration);
      if (posterOk) {
        posterUrl = `/uploads/${ym}/${baseName}-poster.jpg`;
      }
      if (fs.existsSync(rawPath) && path.resolve(rawPath) !== path.resolve(outMp4Path)) {
        fs.unlinkSync(rawPath);
      }
      finalRelative = `${ym}/${baseName}.mp4`;
      finalPublicUrl = `/uploads/${finalRelative}`;
      finalSize = fs.statSync(outMp4Path).size;
      finalMime = 'video/mp4';
    } else {
      throw new Error('Compressed file empty');
    }
  } catch (err) {
    // Graceful fallback: keep original uploaded video file so upload never hard-fails
    console.error('Video compression fallback triggered:', err);
    if (fs.existsSync(outMp4Path)) {
      try {
        fs.unlinkSync(outMp4Path);
      } catch {
        // ignore
      }
    }
    const fallbackName = `${baseName}${rawExt || '.mp4'}`;
    const fallbackPath = path.join(subDir, fallbackName);
    if (fs.existsSync(rawPath)) {
      fs.renameSync(rawPath, fallbackPath);
    }
    finalRelative = `${ym}/${fallbackName}`;
    finalPublicUrl = `/uploads/${finalRelative}`;
    finalSize = fs.existsSync(fallbackPath) ? fs.statSync(fallbackPath).size : job.originalSize;
    finalMime = mimeType || 'video/mp4';
  }

  const db = getDb();
  const res = db
    .prepare(`
      INSERT INTO media_files (filename, original_name, mime_type, media_type, size, url, created_at)
      VALUES (?, ?, ?, 'video', ?, ?, ?)
    `)
    .run(finalRelative, originalName, finalMime, finalSize, finalPublicUrl, new Date().toISOString());

  job.mediaId = Number(res.lastInsertRowid);
  job.url = finalPublicUrl;
  job.posterUrl = posterUrl;
  job.compressedSize = finalSize;
  job.progress = 100;
  job.status = 'done';
}

export function enqueueVideoCompression(params: {
  rawPath: string;
  ym: string;
  originalName: string;
  mimeType: string;
  originalSize: number;
}): VideoJob {
  const jobId = crypto.randomBytes(8).toString('hex');
  const job: VideoJob = {
    id: jobId,
    status: 'queued',
    progress: 1,
    originalSize: params.originalSize,
    createdAt: Date.now(),
  };
  getJobMap().set(jobId, job);

  const prev = globalForVideo.__videoQueue || Promise.resolve();
  globalForVideo.__videoQueue = prev
    .catch(() => {})
    .then(() =>
      runCompressionPipeline(
        job,
        params.rawPath,
        params.ym,
        params.originalName,
        params.mimeType
      )
    )
    .catch((err) => {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : '视频处理失败';
    });

  return job;
}
