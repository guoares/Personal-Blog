import React from 'react';
import { Mail, MessageSquare, Globe } from 'lucide-react';
import { getSiteSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default function AboutPage() {
  const settings = getSiteSettings();
  return (
    <div className="reading-container" style={{ paddingTop: 34, paddingBottom: 56 }}>
      <div className="hero-card" style={{ marginBottom: 32 }}>
        <img
          src={settings.blogger_avatar || '/images/seed/avatar.jpg'}
          alt={settings.blogger_name}
          className="hero-avatar"
        />
        <div className="hero-content">
          <h1>{settings.blogger_name}</h1>
          <p className="hero-quote">{settings.blogger_bio}</p>
        </div>
      </div>

      <article
        className="prose"
        dangerouslySetInnerHTML={{
          __html:
            settings.about_html ||
            '<p>你好，欢迎来到我的个人博客。你可以在管理后台的「网站设置」中随时编辑这里的自我介绍。</p>',
        }}
      />

      {(settings.wechat_id || settings.email || settings.github_url) && (
        <div
          style={{
            marginTop: 36,
            paddingTop: 24,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          {settings.wechat_id && (
            <div className="pill">
              <MessageSquare size={15} style={{ color: 'var(--accent)' }} />
              <span>微信：{settings.wechat_id}</span>
            </div>
          )}
          {settings.email && (
            <a href={`mailto:${settings.email}`} className="pill">
              <Mail size={15} style={{ color: 'var(--accent)' }} />
              <span>{settings.email}</span>
            </a>
          )}
          {settings.github_url && (
            <a href={settings.github_url} target="_blank" rel="noopener noreferrer" className="pill">
              <Globe size={15} style={{ color: 'var(--accent)' }} />
              <span>主页链接</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
