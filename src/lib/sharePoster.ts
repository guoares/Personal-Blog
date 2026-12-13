'use client';

import QRCode from 'qrcode';

export interface SharePosterOptions {
  title: string;
  excerpt: string;
  coverImage?: string;
  articleUrl: string;
  siteName: string;
  dateLabel: string;
}

export interface SharePosterResult {
  dataUrl: string;
  blob: Blob;
  file: File;
}

export interface ShareEnvInfo {
  isWeChat: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  canShareLink: boolean;
  canShareFiles: boolean;
}

export function buildMomentsCaption(title: string, excerpt: string, articleUrl: string): string {
  return `📖 ${title}\n\n${excerpt ? `${excerpt}\n\n` : ''}👉 阅读全文：${articleUrl}`;
}

export function detectShareEnv(): ShareEnvInfo {
  if (typeof navigator === 'undefined') {
    return {
      isWeChat: false,
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      canShareLink: false,
      canShareFiles: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isWeChat = /micromessenger/i.test(ua);
  const isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const isMobile = isIOS || isAndroid || /mobile/i.test(ua);
  const canShareLink = !isWeChat && typeof navigator.share === 'function';

  let canShareFiles = false;
  if (canShareLink && typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
    try {
      const dummy = new File([''], 't.png', { type: 'image/png' });
      canShareFiles = navigator.canShare({ files: [dummy] });
    } catch {
      canShareFiles = false;
    }
  }

  return {
    isWeChat,
    isIOS,
    isAndroid,
    isMobile,
    canShareLink,
    canShareFiles,
  };
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const chars = Array.from(text || '');
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const testLine = line + ch;
    const width = ctx.measureText(testLine).width;
    if (width > maxWidth && line.length > 0) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(line.slice(0, -1) + '…', x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = ch;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const isExternal = /^https?:\/\//i.test(src) && !src.startsWith(window.location.origin);
    if (isExternal) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function generateSharePoster(options: SharePosterOptions): Promise<SharePosterResult> {
  const { title, excerpt, coverImage, articleUrl, siteName, dateLabel } = options;

  const W = 750;
  const H = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Warm paper background
  ctx.fillStyle = '#fcfbf8';
  ctx.fillRect(0, 0, W, H);

  // Subtle outer border frame
  ctx.strokeStyle = '#e5ddd0';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, W - 52, H - 52);

  // Cover image or warm gradient banner
  const coverX = 52;
  const coverY = 56;
  const coverW = W - 104;
  const coverH = 380;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(coverX, coverY, coverW, coverH, 16);
  ctx.clip();

  let coverDrawn = false;
  if (coverImage) {
    try {
      const img = await loadImage(coverImage);
      const scale = Math.max(coverW / img.width, coverH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = coverX + (coverW - drawW) / 2;
      const dy = coverY + (coverH - drawH) / 2;
      ctx.drawImage(img, dx, dy, drawW, drawH);
      coverDrawn = true;
    } catch {
      coverDrawn = false;
    }
  }

  if (!coverDrawn) {
    const grad = ctx.createLinearGradient(coverX, coverY, coverX + coverW, coverY + coverH);
    grad.addColorStop(0, '#f3ece0');
    grad.addColorStop(1, '#e7d7c3');
    ctx.fillStyle = grad;
    ctx.fillRect(coverX, coverY, coverW, coverH);
    ctx.fillStyle = '#b75333';
    ctx.font = '600 32px "Noto Serif SC", Georgia, serif';
    ctx.fillText(siteName, coverX + 40, coverY + coverH / 2 + 12);
  }
  ctx.restore();

  // Date & Site pill
  ctx.fillStyle = '#b75333';
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`${siteName}  ·  ${dateLabel}`, 56, 488);

  // Title
  ctx.fillStyle = '#2e2620';
  ctx.font = '700 38px "Noto Serif SC", "Songti SC", Georgia, serif';
  const afterTitleY = wrapText(ctx, title, 56, 548, W - 112, 54, 3);

  // Divider accent bar
  ctx.fillStyle = '#b75333';
  ctx.fillRect(56, afterTitleY + 6, 48, 4);

  // Excerpt
  ctx.fillStyle = '#685d54';
  ctx.font = '400 25px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  wrapText(
    ctx,
    excerpt || '点击二维码进入博客阅读完整图文与视频内容。',
    56,
    afterTitleY + 54,
    W - 112,
    42,
    4
  );

  // Bottom QR card
  const cardY = 875;
  ctx.fillStyle = '#f5f1e9';
  ctx.beginPath();
  ctx.roundRect(52, cardY, W - 104, 180, 16);
  ctx.fill();
  ctx.strokeStyle = '#e5ddd0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Real QR code
  const qrDataUrl = await QRCode.toDataURL(articleUrl, {
    width: 140,
    margin: 1,
    color: { dark: '#2e2620', light: '#ffffff' },
  });
  const qrImg = await loadImage(qrDataUrl);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(74, cardY + 20, 140, 140, 10);
  ctx.fill();
  ctx.drawImage(qrImg, 78, cardY + 24, 132, 132);

  // QR instruction text
  ctx.fillStyle = '#2e2620';
  ctx.font = '700 26px "Noto Serif SC", sans-serif';
  ctx.fillText('长按识别二维码 · 阅读全文', 240, cardY + 74);

  ctx.fillStyle = '#8b7e72';
  ctx.font = '400 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(`来自 ${siteName}`, 240, cardY + 114);
  ctx.fillText(articleUrl.replace(/^https?:\/\//, '').slice(0, 34), 240, cardY + 146);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to export poster blob'));
    }, 'image/png');
  });

  const safeTitle = (title || 'article').replace(/[\\/:*?"<>|]/g, '').slice(0, 20) || 'article';
  const file = new File([blob], `${safeTitle}-朋友圈海报.png`, { type: 'image/png' });

  return { dataUrl, blob, file };
}
