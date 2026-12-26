import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, setPostUnlockCookie } from '@/lib/auth';
import { getPostBySlug } from '@/lib/db';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (!checkRateLimit(`unlock:${ip}:${slug}`, 15, 1000 * 60 * 10)) {
    return NextResponse.json({ error: '尝试次数过多，请 10 分钟后再试' }, { status: 429 });
  }

  const post = getPostBySlug(decodeURIComponent(slug));
  if (!post || post.visibility !== 'password') {
    return NextResponse.json({ error: '文章不存在或无需密码' }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const input = String(body?.password || '').trim();
  if (!input || input !== (post.access_password || '')) {
    return NextResponse.json({ error: '密码不正确，请再检查一下' }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  setPostUnlockCookie(res, post.id, post.access_password || '');
  return res;
}
