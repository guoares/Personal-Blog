import { NextResponse } from 'next/server';
import { getPublishedPosts, getSiteSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const settings = getSiteSettings();
  const baseUrl = (settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/+$/, '');
  const posts = getPublishedPosts({ excludePassword: true });

  const staticPages = ['', '/about'];
  const urls = [
    ...staticPages.map(
      (p) => `  <url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${p === '' ? '1.0' : '0.8'}</priority></url>`
    ),
    ...posts.map(
      (p) =>
        `  <url><loc>${baseUrl}/posts/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod><changefreq>monthly</changefreq><priority>0.9</priority></url>`
    ),
  ].join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}
