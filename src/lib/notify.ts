import nodemailer from 'nodemailer';
import { getAdminSiteSettings } from './db';

export interface NotificationPayload {
  title: string;
  body: string;
  link?: string;
}

export interface NotificationResult {
  sent: string[];
  errors: string[];
}

async function sendWebhook(url: string, payload: NotificationPayload): Promise<void> {
  const trimmed = url.trim();
  const fullText = payload.link ? `${payload.body}\n\n查看链接：${payload.link}` : payload.body;

  let reqInit: RequestInit;
  if (/sctapi\.ftqq\.com/i.test(trimmed)) {
    // Server酱 Turbo
    const form = new URLSearchParams();
    form.set('title', payload.title);
    form.set('desp', fullText);
    reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    };
  } else if (/pushplus\.plus/i.test(trimmed)) {
    reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        content: fullText,
        template: 'txt',
      }),
    };
  } else if (/qyapi\.weixin\.qq\.com/i.test(trimmed)) {
    // 企业微信群机器人
    reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgtype: 'text',
        text: { content: `${payload.title}\n\n${fullText}` },
      }),
    };
  } else if (/api\.day\.app/i.test(trimmed)) {
    // Bark (iOS)
    reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        body: payload.body,
        ...(payload.link ? { url: payload.link } : {}),
      }),
    };
  } else {
    // Generic JSON webhook (compatible with Feishu / DingTalk / ntfy / custom)
    reqInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: payload.title,
        content: fullText,
        text: `${payload.title}\n\n${fullText}`,
        msg_type: 'text',
        msgtype: 'text',
        link: payload.link || '',
      }),
    };
  }

  const res = await fetch(trimmed, {
    ...reqInit,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
}

export async function sendCommentNotification(payload: NotificationPayload): Promise<NotificationResult> {
  const settings = getAdminSiteSettings();
  const sent: string[] = [];
  const errors: string[] = [];

  if (settings.notify_webhook_url?.trim()) {
    try {
      await sendWebhook(settings.notify_webhook_url, payload);
      sent.push('微信/Webhook 推送');
    } catch (err) {
      errors.push(`Webhook 推送失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (
    settings.notify_smtp_host?.trim() &&
    settings.notify_smtp_user?.trim() &&
    settings.notify_smtp_pass?.trim() &&
    settings.notify_email_to?.trim()
  ) {
    try {
      const port = Number(settings.notify_smtp_port) || 465;
      const transporter = nodemailer.createTransport({
        host: settings.notify_smtp_host.trim(),
        port,
        secure: port === 465,
        auth: {
          user: settings.notify_smtp_user.trim(),
          pass: settings.notify_smtp_pass.trim(),
        },
        connectionTimeout: 10000,
      });

      const textBody = payload.link ? `${payload.body}\n\n打开查看：${payload.link}` : payload.body;
      await transporter.sendMail({
        from: `"${settings.site_name}" <${settings.notify_smtp_user.trim()}>`,
        to: settings.notify_email_to.trim(),
        subject: payload.title,
        text: textBody,
      });
      sent.push('邮件提醒');
    } catch (err) {
      errors.push(`邮件发送失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return { sent, errors };
}
