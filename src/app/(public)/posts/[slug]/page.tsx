import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Eye, Lock, Tag } from 'lucide-react';
import { getAdminSession, isPostUnlocked } from '@/lib/auth';
import { getAdjacentPosts, getApprovedComments, getPostBySlug, getSiteSettings } from '@/lib/db';
import { estimateReadingMinutes, formatDateCN, processHtmlWithToc } from '@/lib/html';
import { ArticleReaderClient } from '@/components/ArticleReaderClient';
import { ArticleToc } from '@/components/ArticleToc';
import { CommentSection } from '@/components/CommentSection';
import { PostPasswordGate } from '@/components/PostPasswordGate';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(decodeURIComponent(slug), true);
  const settings = getSiteSettings();

  if (!post) {
    return { title: '文章未找到' };
  }

  const nowMs = Date.now();
  const isDraft = post.status !== 'published';
  const isScheduled = post.status === 'published' && new Date(post.published_at).getTime() > nowMs;
  const isPrivate = post.visibility === 'private';

  if (isDraft || isScheduled || isPrivate) {
    const admin = await getAdminSession();
    if (!admin) {
      return { title: '文章未找到' };
    }
  }

  const isPassword = post.visibility === 'password';
  const description = isPassword
    ? '本文已设置密码保护，请输入密码后阅读。'
    : post.excerpt || post.content_text.slice(0, 140);

  const baseUrl = (settings.site_url || 'https://blog.bh9fdz.cn').replace(/\/+$/, '');
  const cover = post.cover_image || settings.blogger_avatar || '/images/seed/avatar.jpg';
  const absoluteCover = cover.startsWith('http') ? cover : `${baseUrl}${cover}`;

  const shouldNoIndex = isPassword || isPrivate || isDraft || isScheduled;

  return {
    title: post.title,
    description,
    ...(shouldNoIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'article',
      title: post.title,
      description,
      url: `${baseUrl}/posts/${encodeURIComponent(post.slug)}`,
      siteName: settings.site_name,
      images: [{ url: absoluteCover, width: 1200, height: 630, alt: post.title }],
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
  const post = getPostBySlug(decodedSlug, true);
  if (!post) notFound();

  const adminSession = await getAdminSession();
  const isAdmin = Boolean(adminSession);
  const nowMs = Date.now();
  const isDraft = post.status !== 'published';
  const isScheduled = post.status === 'published' && new Date(post.published_at).getTime() > nowMs;
  const isPrivate = post.visibility === 'private';
  const isPassword = post.visibility === 'password';

  if ((isDraft || isScheduled || isPrivate) && !isAdmin) {
    notFound();
  }

  if (isPassword && !isAdmin) {
    const unlocked = await isPostUnlocked(post.id, post.access_password || '');
    if (!unlocked) {
      return (
        <PostPasswordGate
          slug={post.slug}
          title={post.title}
          passwordHint={post.password_hint}
        />
      );
    }
  }

  const settings = getSiteSettings();
  const comments = getApprovedComments(post.id);
  const adjacent = getAdjacentPosts(post.published_at, post.id);
  const { html, toc } = processHtmlWithToc(post.content_html);
  const readMinutes = estimateReadingMinutes(post.content_text);
  const dateLabel = formatDateCN(post.published_at);

  const previewNotices: string[] = [];
  if (isDraft) previewNotices.push('草稿未发布');
  if (isScheduled) previewNotices.push(`定时发布（${dateLabel} 公开）`);
  if (isPrivate) previewNotices.push('私密文章（仅自己可见）');
  if (isPassword && isAdmin) previewNotices.push('加密文章（博主免密预览）');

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

        {previewNotices.length > 0 && (
          <div className="preview-banner">
            <Lock size={14} style={{ flexShrink: 0 }} />
            <span>博主预览模式：{previewNotices.join(' · ')}</span>
          </div>
        )}

        <header className="article-header">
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

      <ArticleToc toc={toc} />
    </div>
  );
}

