import React from 'react';
import { getSiteSettings } from '@/lib/db';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BackToTop } from '@/components/BackToTop';
import { VisitTracker } from '@/components/VisitTracker';

export const dynamic = 'force-dynamic';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const settings = getSiteSettings();
  return (
    <>
      <SiteHeader siteName={settings.site_name} avatar={settings.blogger_avatar} />
      <main style={{ minHeight: 'calc(100vh - 220px)' }}>{children}</main>
      <SiteFooter settings={settings} />
      <BackToTop />
      <VisitTracker />
    </>
  );
}

