import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, createDailyVisitorHash } from '@/lib/auth';
import { getLocalDateStr, recordVisit } from '@/lib/db';

const BOT_RE = /bot|spider|crawl|slurp|mediapartners|facebookexternalhit|bingpreview|lighthouse|curl|wget|python/i;

export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT_RE.test(ua)) {
    return NextResponse.json({ ok: true });
  }

  const body = await req.json().catch(() => null);
  const visitPath = String(body?.path || '/').slice(0, 180);
  if (visitPath.startsWith('/admin')) {
    return NextResponse.json({ ok: true });
  }

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const dateStr = getLocalDateStr();
  const visitorHash = createDailyVisitorHash(ip, ua, dateStr);

  // Deduplicate rapid reloads of same path within 2 minutes
  if (!checkRateLimit(`visit:${visitorHash}:${visitPath}`, 1, 1000 * 60 * 2)) {
    return NextResponse.json({ ok: true });
  }

  const isMobile = /iphone|ipad|ipod|android|mobile|micromessenger/i.test(ua);
  recordVisit({
    path: visitPath,
    device: isMobile ? 'mobile' : 'desktop',
    visitorHash,
  });

  return NextResponse.json({ ok: true });
}
