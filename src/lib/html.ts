import sanitizeHtml from 'sanitize-html';
import type { TocItem } from './types';

export function sanitizeRichHtml(dirty: string): string {
  return sanitizeHtml(dirty || '', {
    allowedTags: [
      'h1', 'h2', 'h3', 'h4', 'p', 'br', 'hr',
      'strong', 'b', 'em', 'i', 'u', 's', 'del', 'mark', 'span', 'sub', 'sup',
      'blockquote', 'pre', 'code',
      'ul', 'ol', 'li',
      'a', 'img', 'figure', 'figcaption',
      'video', 'audio', 'source', 'iframe',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'div',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'title'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      video: ['src', 'poster', 'controls', 'playsinline', 'preload', 'width', 'height', 'loop', 'muted'],
      audio: ['src', 'controls', 'preload', 'loop', 'data-title'],
      source: ['src', 'type'],
      iframe: ['src', 'title', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'scrolling'],
      h1: ['id', 'style'],
      h2: ['id', 'style'],
      h3: ['id', 'style'],
      h4: ['id', 'style'],
      p: ['style'],
      span: ['style'],
      mark: ['style', 'data-color'],
      div: ['class', 'data-video-wrapper', 'data-audio-card'],
      figure: ['class'],
      code: ['class'],
      pre: ['class'],
    },
    allowedIframeHostnames: [
      'player.bilibili.com',
      'www.youtube.com',
      'www.youtube-nocookie.com',
      'player.vimeo.com',
      'v.qq.com',
    ],
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https', 'data'],
      video: ['http', 'https'],
      audio: ['http', 'https'],
      source: ['http', 'https'],
    },
    allowedStyles: {
      '*': {
        'text-align': [/^(left|center|right|justify)$/],
        'color': [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^hsl\(/],
        'background-color': [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^hsl\(/],
      },
    },
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || '';
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
          },
        };
      },
      video: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          controls: 'controls',
          playsinline: 'true',
          preload: attribs.preload || 'metadata',
        },
      }),
      audio: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          controls: 'controls',
          preload: attribs.preload || 'metadata',
        },
      }),
    },
  });
}

export function extractPlainText(html: string): string {
  return (html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectHasVideo(html: string): boolean {
  return /<video[\s>]|<iframe[\s>]/i.test(html || '');
}

export function processHtmlWithToc(html: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  let index = 0;
  const processed = (html || '').replace(/<(h[1-3])([^>]*)>([\s\S]*?)<\/\1>/gi, (match, tag, attrs, inner) => {
    const text = extractPlainText(inner);
    if (!text) return match;
    index += 1;
    const id = `section-${index}`;
    const level = Number(tag.charAt(1));
    toc.push({ id, text, level });
    const cleanedAttrs = attrs.replace(/\sid="[^"]*"/gi, '');
    return `<${tag}${cleanedAttrs} id="${id}">${inner}</${tag}>`;
  });
  return { html: processed, toc };
}

export function estimateReadingMinutes(text: string): number {
  const clean = (text || '').trim();
  if (!clean) return 1;
  const cjkCount = (clean.match(/[\u4e00-\u9fa5]/g) || []).length;
  const latinWords = clean
    .replace(/[\u4e00-\u9fa5]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.ceil(cjkCount / 360 + latinWords / 200);
  return Math.max(1, minutes);
}

export function slugify(input: string): string {
  const cleaned = (input || '')
    .trim()
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!cleaned) {
    return `post-${Date.now().toString(36)}`;
  }
  // Prefer ASCII slug if possible; otherwise keep short readable slug with timestamp fallback
  const asciiOnly = cleaned.replace(/[^\w-]+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
  if (asciiOnly.length >= 3) {
    return asciiOnly.slice(0, 64);
  }
  return `p-${Date.now().toString(36)}`;
}

function getBeijingDateParts(iso: string): { y: string; m: string; day: string } | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  if (!y || !m || !day) return null;
  return { y, m, day };
}

export function formatDateCN(iso: string): string {
  if (!iso) return '';
  const p = getBeijingDateParts(iso);
  if (!p) return iso.slice(0, 10);
  return `${p.y}年${p.m}月${p.day}日`;
}

export function formatDateShort(iso: string): string {
  if (!iso) return '';
  const p = getBeijingDateParts(iso);
  if (!p) return iso.slice(0, 10);
  return `${p.y}-${p.m}-${p.day}`;
}

