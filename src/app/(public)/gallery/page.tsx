import React from 'react';
import { getGalleryItems } from '@/lib/db';
import { GalleryClient } from '@/components/GalleryClient';

export const dynamic = 'force-dynamic';

export default function GalleryPage() {
  const items = getGalleryItems();
  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.8rem', marginBottom: 8 }}>光影与作品</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: 18 }}>
        记录旅途中的定格照片、日常短视频与个人作品，点击任意卡片即可沉浸浏览。
      </p>
      <GalleryClient items={items} />
    </div>
  );
}
