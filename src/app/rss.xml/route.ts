import { NextResponse } from 'next/server';
import { getPublishedPosts, getSiteSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const settings = getSiteSettings();
  const baseUrl = (settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/+$/, '');
  const posts = getPublishedPosts({ limit: 30, excludePassword: true });

  const items = posts
    .map((p) => {
      const link = `${baseUrl}/posts/${encodeURIComponent(p.slug)}`;
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <description>${escapeXml(p.excerpt || p.content_text.slice(0, 180))}</description>
      <pubDate>${new Date(p.published_at).toUTCString()}</pubDate>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(settings.site_name)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(settings.site_subtitle)}</description>
    <language>zh-CN</language>
    <atom:link href="${escapeXml(baseUrl)}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}
