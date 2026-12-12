import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Eye, Tag, Video } from 'lucide-react';
import { getAdjacentPosts, getApprovedComments, getPostBySlug, getSiteSettings } from '@/lib/db';
import { estimateReadingMinutes, formatDateCN, processHtmlWithToc } from '@/lib/html';
import { ArticleReaderClient } from '@/components/ArticleReaderClient';
import { CommentSection } from '@/components/CommentSection';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(decodeURIComponent(slug));
  const settings = getSiteSettings();
  if (!post) {
    return { title: '文章未找到' };
  }

  const baseUrl = (settings.site_url || 'https://www.bh9fdz.cn').replace(/\/+$/, '');
  const cover = post.cover_image || settings.blogger_avatar || '/images/seed/avatar.jpg';
  const absoluteCover = cover.startsWith('http') ? cover : `${baseUrl}${cover}`;

  return {
    title: post.title,
    description: post.excerpt || post.content_text.slice(0, 140),
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.excerpt || post.content_text.slice(0, 140),
      url: `${baseUrl}/posts/${encodeURIComponent(post.slug)}`,
      siteName: settings.site_name,
      images: [{ url: absoluteCover, alt: post.title }],
      publishedTime: post.published_at,
    },
  };
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const post = getPostBySlug(decodedSlug);
  if (!post) notFound();

  const settings = getSiteSettings();
  const comments = getApprovedComments(post.id);
  const adjacent = getAdjacentPosts(post.published_at, post.id);
  const { html, toc } = processHtmlWithToc(post.content_html);
  const readMinutes = estimateReadingMinutes(post.content_text);
  const dateLabel = formatDateCN(post.published_at);

  return (
    <div className={`article-layout ${toc.length === 0 ? 'no-toc' : ''}`}>
      <article style={{ minWidth: 0 }}>
        <div style={{ marginBottom: 14 }}>
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.88rem',
              color: 'var(--text-muted)',
            }}
          >
            <ArrowLeft size={15} />
            <span>返回首页</span>
          </Link>
        </div>

        <header className="article-header">
          <div className="post-badges">
            {post.category_name && (
              <Link href={`/?category=${encodeURIComponent(post.category_slug || '')}`} className="badge badge-accent">
                {post.category_name}
              </Link>
            )}
            {post.has_video ? (
              <span className="badge badge-video">
                <Video size={12} />
                <span>含视频内容</span>
              </span>
            ) : null}
          </div>

          <h1 className="article-title">{post.title}</h1>

          <div className="article-meta">
            <span className="meta-item">
              <Calendar size={14} />
              {dateLabel}
            </span>
            <span className="meta-item">
              <Clock size={14} />
              约 {readMinutes} 分钟阅读
            </span>
            <span className="meta-item">
              <Eye size={14} />
              {post.views} 次阅读
            </span>
          </div>
        </header>

        {post.cover_image && (
          <div className="article-cover">
            <img src={post.cover_image} alt={post.title} />
          </div>
        )}

        <ArticleReaderClient
          slug={post.slug}
          title={post.title}
          excerpt={post.excerpt}
          coverImage={post.cover_image}
          siteName={settings.site_name}
          siteUrl={settings.site_url}
          dateLabel={dateLabel}
          initialViews={post.views}
          initialLikes={post.likes}
          commentCount={comments.length}
          contentHtml={html}
          toc={toc}
        />

        {post.tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22 }}>
            {post.tags.map((tag) => (
              <Link
                key={tag}
                href={`/?tag=${encodeURIComponent(tag)}`}
                className="badge"
                style={{ padding: '4px 12px' }}
              >
                <Tag size={12} />
                <span>{tag}</span>
              </Link>
            ))}
          </div>
        )}

        {/* Adjacent Posts Navigation */}
        {(adjacent.prev || adjacent.next) && (
          <nav
            aria-label="上下篇文章"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
              marginTop: 32,
            }}
          >
            {adjacent.prev ? (
              <Link
                href={`/posts/${encodeURIComponent(adjacent.prev.slug)}`}
                className="admin-card"
                style={{ padding: 16 }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>← 上一篇</div>
                <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '0.96rem' }}>
                  {adjacent.prev.title}
                </div>
              </Link>
            ) : (
              <div />
            )}
            {adjacent.next && (
              <Link
                href={`/posts/${encodeURIComponent(adjacent.next.slug)}`}
                className="admin-card"
                style={{ padding: 16, textAlign: 'right' }}
              >
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 4 }}>下一篇 →</div>
                <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, fontSize: '0.96rem' }}>
                  {adjacent.next.title}
                </div>
              </Link>
            )}
          </nav>
        )}

        <CommentSection
          slug={post.slug}
          initialComments={comments}
          requireApproval={Boolean(settings.comment_require_approval)}
        />
      </article>

      {toc.length > 0 && (
        <aside className="toc-sidebar" aria-label="文章目录">
          <div className="toc-title">文章目录</div>
          <ul className="toc-list">
            {toc.map((item) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className={item.level === 3 ? 'toc-level-3' : ''}>
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}
