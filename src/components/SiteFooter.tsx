import React from 'react';
import Link from 'next/link';
import type { SiteSettings } from '@/lib/types';

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <p>{settings.footer_text || `© ${new Date().getFullYear()} ${settings.site_name}`}</p>
          {settings.icp_number && (
            <p style={{ marginTop: 4 }}>
              <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">
                {settings.icp_number}
              </a>
            </p>
          )}
        </div>
        <div className="footer-links">
          <Link href="/archive">归档</Link>
          <Link href="/gallery">光影</Link>
          <a href="/rss.xml" target="_blank" rel="noopener noreferrer">
            RSS 订阅
          </a>
          <Link href="/admin">写文章 / 管理后台</Link>
        </div>
      </div>
    </footer>
  );
}
