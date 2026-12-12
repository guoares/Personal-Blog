'use client';

import React, { useState } from 'react';
import { ExternalLink, Play, X } from 'lucide-react';
import type { GalleryItem } from '@/lib/types';
import { formatDateShort } from '@/lib/html';

export function GalleryClient({ items }: { items: GalleryItem[] }) {
  const categories = ['全部', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];
  const [selectedCat, setSelectedCat] = useState('全部');
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);

  const filtered = selectedCat === '全部' ? items : items.filter((i) => i.category === selectedCat);

  return (
    <>
      {categories.length > 1 && (
        <div className="category-bar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill ${selectedCat === cat ? 'active' : ''}`}
              onClick={() => setSelectedCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          还没有上传光影照片或视频作品，登录管理后台即可随时添加。
        </div>
      ) : (
        <div className="gallery-grid">
          {filtered.map((item) => (
            <article key={item.id} className="gallery-card" onClick={() => setActiveItem(item)}>
              <div className="gallery-media-box">
                {item.media_type === 'video' ? (
                  <>
                    {item.poster_url ? (
                      <img src={item.poster_url} alt={item.title} loading="lazy" />
                    ) : (
                      <video src={item.media_url} muted playsInline preload="metadata" />
                    )}
                    <span className="video-play-pill">
                      <Play size={12} fill="currentColor" />
                      <span>视频</span>
                    </span>
                  </>
                ) : (
                  <img src={item.media_url} alt={item.title} loading="lazy" />
                )}
              </div>
              <div className="gallery-card-body">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="badge">{item.category || '光影记录'}</span>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {formatDateShort(item.created_at)}
                  </span>
                </div>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem', marginBottom: 6 }}>
                  {item.title}
                </h3>
                {item.description && (
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    {item.description}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {activeItem && (
        <div className="modal-backdrop" onClick={() => setActiveItem(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 760, padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.2rem' }}>{activeItem.title}</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {activeItem.category} · {formatDateShort(activeItem.created_at)}
                </span>
              </div>
              <button type="button" className="icon-btn" onClick={() => setActiveItem(null)} aria-label="关闭预览">
                <X size={18} />
              </button>
            </div>

            <div style={{ borderRadius: 12, overflow: 'hidden', background: '#111', marginBottom: 14 }}>
              {activeItem.media_type === 'video' ? (
                <video
                  src={activeItem.media_url}
                  poster={activeItem.poster_url || undefined}
                  controls
                  playsInline
                  autoPlay
                  style={{ width: '100%', maxHeight: '65vh', margin: '0 auto' }}
                />
              ) : (
                <img
                  src={activeItem.media_url}
                  alt={activeItem.title}
                  style={{ width: '100%', maxHeight: '68vh', objectFit: 'contain', margin: '0 auto' }}
                />
              )}
            </div>

            {activeItem.description && (
              <p style={{ fontSize: '0.95rem', lineHeight: 1.75, color: 'var(--text-secondary)', marginBottom: 12 }}>
                {activeItem.description}
              </p>
            )}

            {activeItem.external_url && (
              <a
                href={activeItem.external_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-soft btn-sm"
              >
                <ExternalLink size={14} />
                <span>访问相关链接</span>
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}
