import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getVideoJob } from '@/lib/video';

export async function GET(req: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const jobId = (req.nextUrl.searchParams.get('job_id') || '').trim();
  if (!jobId) {
    return NextResponse.json({ error: '缺少 job_id' }, { status: 400 });
  }

  const job = getVideoJob(jobId);
  if (!job) {
    return NextResponse.json({ error: '任务不存在或已过期' }, { status: 404 });
  }

  return NextResponse.json({ job });
}
