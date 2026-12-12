'use client';

import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Share2, X } from 'lucide-react';

interface WeChatShareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  excerpt: string;
  coverImage?: string;
  articleUrl: string;
  siteName: string;
  dateLabel: string;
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

export function WeChatShareModal({
  open,
  onClose,
  title,
  excerpt,
  coverImage,
  articleUrl,
  siteName,
  dateLabel,
}: WeChatShareModalProps) {
  const [posterDataUrl, setPosterDataUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const momentsCaption = `📖 ${title}\n\n${excerpt ? `${excerpt}\n\n` : ''}👉 阅读全文：${articleUrl}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    async function buildPoster() {
      setGenerating(true);
      try {
        const W = 750;
        const H = 1120;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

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

        if (!cancelled) {
          setPosterDataUrl(canvas.toDataURL('image/png'));
        }
      } finally {
        if (!cancelled) setGenerating(false);
      }
    }

    buildPoster();
    return () => {
      cancelled = true;
    };
  }, [open, title, excerpt, coverImage, articleUrl, siteName, dateLabel]);

  if (!open) return null;

  const copyToClipboard = async (text: string, type: 'caption' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    if (type === 'caption') {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2200);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const downloadPoster = () => {
    if (!posterDataUrl) return;
    const a = document.createElement('a');
    a.href = posterDataUrl;
    a.download = `${title.slice(0, 20)}-朋友圈海报.png`;
    a.click();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Share2 size={18} style={{ color: 'var(--accent)' }} />
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem' }}>分享到微信朋友圈</strong>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭分享窗口">
            <X size={17} />
          </button>
        </div>

        <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 14 }}>
          📱 手机端直接<strong>长按下方海报保存图片</strong>发朋友圈，读者扫码即可直达文章；也可以一键复制朋友圈推荐文案。
        </p>

        <div
          style={{
            background: 'var(--bg-soft)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 10,
            marginBottom: 16,
            textAlign: 'center',
          }}
        >
          {generating || !posterDataUrl ? (
            <div style={{ padding: '60px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              正在生成高清朋友圈海报...
            </div>
          ) : (
            <img
              src={posterDataUrl}
              alt="微信朋友圈分享海报"
              style={{
                width: '100%',
                maxHeight: '52vh',
                objectFit: 'contain',
                borderRadius: 8,
                margin: '0 auto',
              }}
            />
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            onClick={() => copyToClipboard(momentsCaption, 'caption')}
          >
            {copiedText ? <Check size={16} /> : <Copy size={16} />}
            <span>{copiedText ? '已复制！直接去朋友圈粘贴即可' : '一键复制朋友圈文案 + 链接'}</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button type="button" className="btn btn-soft" onClick={downloadPoster} disabled={!posterDataUrl}>
              <Download size={16} />
              <span>保存海报图</span>
            </button>
            <button type="button" className="btn btn-soft" onClick={() => copyToClipboard(articleUrl, 'link')}>
              {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              <span>{copiedLink ? '链接已复制' : '仅复制链接'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
