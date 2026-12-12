'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Heart, List, MessageCircle, Share2, Type, X } from 'lucide-react';
import type { TocItem } from '@/lib/types';
import { WeChatShareModal } from './WeChatShareModal';

interface ArticleReaderClientProps {
  slug: string;
  title: string;
  excerpt: string;
  coverImage?: string;
  siteName: string;
  siteUrl: string;
  dateLabel: string;
  initialViews: number;
  initialLikes: number;
  commentCount: number;
  contentHtml: string;
  toc: TocItem[];
}

const FONT_SIZES = [
  { label: '小', size: '15.5px' },
  { label: '标', size: '17px' },
  { label: '大', size: '19.5px' },
];

export function ArticleReaderClient({
  slug,
  title,
  excerpt,
  coverImage,
  siteName,
  siteUrl,
  dateLabel,
  initialViews,
  initialLikes,
  commentCount,
  contentHtml,
  toc,
}: ArticleReaderClientProps) {
  const [views, setViews] = useState(initialViews);
  const [likes, setLikes] = useState(initialLikes);
  const [liked, setLiked] = useState(false);
  const [fontIdx, setFontIdx] = useState(1);
  const [tocOpen, setTocOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const proseRef = useRef<HTMLDivElement>(null);

  const articleUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/posts/${encodeURIComponent(slug)}`
      : `${siteUrl.replace(/\/+$/, '')}/posts/${encodeURIComponent(slug)}`;

  useEffect(() => {
    const savedSize = localStorage.getItem('blog_reading_font_idx');
    if (savedSize !== null) {
      const n = Number(savedSize);
      if (n >= 0 && n < FONT_SIZES.length) {
        setFontIdx(n);
        document.documentElement.style.setProperty('--reading-font-size', FONT_SIZES[n].size);
      }
    }
    const likedKey = `blog_liked_${slug}`;
    if (localStorage.getItem(likedKey) === '1') {
      setLiked(true);
    }

    // Record view once on mount
    fetch(`/api/posts/${encodeURIComponent(slug)}/view`, { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.views === 'number') setViews(d.views);
      })
      .catch(() => {});
  }, [slug]);

  // Image click-to-zoom lightbox + code block copy buttons
  useEffect(() => {
    const el = proseRef.current;
    if (!el) return;

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG') {
        const src = (target as HTMLImageElement).src;
        if (src) setLightboxImg(src);
      }
    };
    el.addEventListener('click', handleClick);
    return () => el.removeEventListener('click', handleClick);
  }, [contentHtml]);

  const cycleFontSize = () => {
    const next = (fontIdx + 1) % FONT_SIZES.length;
    setFontIdx(next);
    localStorage.setItem('blog_reading_font_idx', String(next));
    document.documentElement.style.setProperty('--reading-font-size', FONT_SIZES[next].size);
  };

  const handleLike = async () => {
    if (liked) return;
    setLiked(true);
    setLikes((v) => v + 1);
    localStorage.setItem(`blog_liked_${slug}`, '1');
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}/like`, { method: 'POST' });
      const data = await res.json();
      if (typeof data.likes === 'number') setLikes(data.likes);
    } catch {
      // keep optimistic UI
    }
  };

  return (
    <>
      <div
        ref={proseRef}
        className="prose"
        dangerouslySetInnerHTML={{ __html: contentHtml }}
      />

      {/* Desktop & Mobile Action Card */}
      <div className="article-actions">
        <div className="action-group">
          <button
            type="button"
            className={`btn ${liked ? 'btn-primary' : 'btn-soft'}`}
            onClick={handleLike}
          >
            <Heart size={16} fill={liked ? 'currentColor' : 'none'} />
            <span>{liked ? '已赞' : '喜欢这篇文章'} · {likes}</span>
          </button>
          <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            已有 {views} 人读过
          </span>
        </div>

        <div className="action-group">
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={cycleFontSize}
            title="调整正文字号"
          >
            <Type size={15} />
            <span>字号：{FONT_SIZES[fontIdx].label}</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShareOpen(true)}
          >
            <Share2 size={16} />
            <span>分享到朋友圈</span>
          </button>
        </div>
      </div>

      {/* Mobile Floating Reading Bar */}
      <div className="mobile-reading-bar" role="toolbar" aria-label="手机阅读工具栏">
        {toc.length > 0 && (
          <button type="button" className="mobile-bar-btn" onClick={() => setTocOpen(true)}>
            <List size={17} />
            <span>目录</span>
          </button>
        )}
        <button type="button" className="mobile-bar-btn" onClick={cycleFontSize}>
          <Type size={17} />
          <span>{FONT_SIZES[fontIdx].label}号字</span>
        </button>
        <button
          type="button"
          className={`mobile-bar-btn ${liked ? 'highlight' : ''}`}
          onClick={handleLike}
        >
          <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
          <span>{likes}</span>
        </button>
        <a href="#comments" className="mobile-bar-btn">
          <MessageCircle size={17} />
          <span>{commentCount}</span>
        </a>
        <button
          type="button"
          className="mobile-bar-btn highlight"
          onClick={() => setShareOpen(true)}
        >
          <Share2 size={17} />
          <span>朋友圈</span>
        </button>
      </div>

      {/* Mobile TOC Slide-Up Modal */}
      {tocOpen && (
        <div className="modal-backdrop" onClick={() => setTocOpen(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <strong style={{ fontFamily: 'var(--font-serif)' }}>文章目录</strong>
              <button type="button" className="icon-btn" onClick={() => setTocOpen(false)} aria-label="关闭目录">
                <X size={17} />
              </button>
            </div>
            <ul className="toc-list">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={item.level === 3 ? 'toc-level-3' : ''}
                    onClick={() => setTocOpen(false)}
                    style={{ padding: '8px 4px', fontSize: '0.96rem' }}
                  >
                    {item.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImg && (
        <div className="modal-backdrop" onClick={() => setLightboxImg(null)}>
          <div style={{ maxWidth: '94vw', maxHeight: '90vh', position: 'relative' }}>
            <img
              src={lightboxImg}
              alt="放大预览"
              style={{ maxWidth: '94vw', maxHeight: '88vh', borderRadius: 12, objectFit: 'contain' }}
            />
          </div>
        </div>
      )}

      {/* WeChat Moments Share Poster Modal */}
      <WeChatShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={title}
        excerpt={excerpt}
        coverImage={coverImage}
        articleUrl={articleUrl}
        siteName={siteName}
        dateLabel={dateLabel}
      />
    </>
  );
}
