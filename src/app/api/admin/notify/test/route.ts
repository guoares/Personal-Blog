import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getAdminSiteSettings } from '@/lib/db';
import { sendCommentNotification } from '@/lib/notify';

export async function POST() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: '未登录' }, { status: 401 });

  const settings = getAdminSiteSettings();
  const hasAny =
    Boolean(settings.notify_webhook_url?.trim()) ||
    Boolean(
      settings.notify_smtp_host?.trim() &&
        settings.notify_smtp_user?.trim() &&
        settings.notify_smtp_pass?.trim() &&
        settings.notify_email_to?.trim()
    );

  if (!hasAny) {
    return NextResponse.json(
      { error: '请先填写并保存至少一种提醒方式（微信推送链接或邮箱 SMTP 设置）' },
      { status: 400 }
    );
  }

  const res = await sendCommentNotification({
    title: `【${settings.site_name}】新评论提醒测试成功`,
    body: '这是一条来自你的个人博客管理后台的测试通知。今后只要有读者在文章下留言，你就会第一时间收到这样的提醒！',
    link: `${(settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/+$/, '')}/admin/comments`,
  });

  if (res.sent.length === 0) {
    return NextResponse.json({ error: res.errors.join('；') || '发送失败' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    message: `已成功发送测试提醒（${res.sent.join(' + ')}）${res.errors.length ? `，部分失败：${res.errors.join('；')}` : ''}`,
  });
}
