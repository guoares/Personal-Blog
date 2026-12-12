import type { Metadata, Viewport } from 'next';
import { getSiteSettings } from '@/lib/db';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fcfbf8' },
    { media: '(prefers-color-scheme: dark)', color: '#121417' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSiteSettings();
  const baseUrl = (settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/+$/, '');
  return {
    title: {
      default: `${settings.site_name} — ${settings.site_subtitle}`,
      template: `%s · ${settings.site_name}`,
    },
    description: settings.site_subtitle || settings.blogger_bio,
    metadataBase: new URL(baseUrl),
    openGraph: {
      type: 'website',
      locale: 'zh_CN',
      siteName: settings.site_name,
      title: settings.site_name,
      description: settings.site_subtitle || settings.blogger_bio,
      images: [settings.blogger_avatar || '/images/seed/avatar.jpg'],
    },
    alternates: {
      types: {
        'application/rss+xml': '/rss.xml',
      },
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
