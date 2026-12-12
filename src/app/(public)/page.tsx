import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Calendar, Eye, Heart, Link2, MessageCircle, Pin, Video } from 'lucide-react';
import { getFriendLinks, getPublishedPosts, getSiteSettings } from '@/lib/db';
import { estimateReadingMinutes, formatDateShort } from '@/lib/html';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>;
}) {
  const params = await searchParams;
  const settings = getSiteSettings();
  const posts = getPublishedPosts({
    tag: params.tag || undefined,
  });
  const friendLinks = getFriendLinks(true);

  return (
    <div className="container">
      <div className={`home-layout ${friendLinks.length === 0 ? 'no-sidebar' : ''}`}>
        {/* Left Sidebar: Friend Links (Sticky on Desktop, Stacked Below on Mobile) */}
        {friendLinks.length > 0 && (
          <aside className="friends-sidebar" aria-label="友站链接">
            <div className="friends-sidebar-header">
              <Link2 size={17} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span>友站与常用链接</span>
            </div>
            <div className="friends-sidebar-list">
              {friendLinks.map((link) => {
                const isImgIcon = link.icon && (link.icon.startsWith('/') || link.icon.startsWith('http'));
                return (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="friend-card"
                  >
                    <div className="friend-icon">
                      {isImgIcon ? (
                        <img src={link.icon} alt={link.name} />
                      ) : (
                        <span>{link.icon || link.name.slice(0, 1)}</span>
                      )}
                    </div>
                    <div className="friend-info">
                      <div className="friend-name">
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {link.name}
                        </span>
                        <ArrowUpRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                      </div>
                      {link.description && <div className="friend-desc">{link.description}</div>}
                    </div>
                  </a>
                );
              })}
            </div>
          </aside>
        )}

        {/* Main Column: Blogger Card + Chronological Posts Feed (No Section/Category Splits) */}
        <div className="home-main">
          <section className="hero-section">
            <div className="hero-card">
              <img
                src={settings.blogger_avatar || '/images/seed/avatar.jpg'}
                alt={settings.blogger_name}
                className="hero-avatar"
              />
              <div className="hero-content">
                <h1>{settings.site_name}</h1>
                <p className="hero-quote">{settings.welcome_quote || settings.site_subtitle}</p>
                <div className="hero-meta">
                  <span>作者：{settings.blogger_name}</span>
                  <span>·</span>
                  <span>{posts.length} 篇文章</span>
                  {params.tag && (
                    <>
                      <span>·</span>
                      <span style={{ color: 'var(--accent)' }}>标签：#{params.tag}</span>
                      <Link href="/" style={{ color: 'var(--text-muted)', textDecoration: 'underline' }}>
                        查看全部
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="posts-list" aria-label="文章列表">
            {posts.length === 0 ? (
              <div className="admin-card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
                暂时还没有已发布的文章。
              </div>
            ) : (
              posts.map((post) => {
                const readMin = estimateReadingMinutes(post.content_text);
                return (
                  <Link
                    key={post.id}
                    href={`/posts/${encodeURIComponent(post.slug)}`}
                    className={`post-card ${post.cover_image ? '' : 'no-cover'}`}
                  >
                    <div className="post-card-body">
                      <div>
                        {(post.is_pinned || post.has_video) ? (
                          <div className="post-badges">
                            {post.is_pinned ? (
                              <span className="badge badge-accent">
                                <Pin size={12} />
                                <span>置顶精选</span>
                              </span>
                            ) : null}
                            {post.has_video ? (
                              <span className="badge badge-video">
                                <Video size={12} />
                                <span>含视频</span>
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        <h2 className="post-card-title">{post.title}</h2>
                        <p className="post-card-excerpt">{post.excerpt}</p>
                      </div>

                      <div className="post-card-meta">
                        <span className="meta-item">
                          <Calendar size={13} />
                          {formatDateShort(post.published_at)}
                        </span>
                        <span className="meta-item">约 {readMin} 分钟阅读</span>
                        <span className="meta-item">
                          <Eye size={13} />
                          {post.views}
                        </span>
                        <span className="meta-item">
                          <Heart size={13} />
                          {post.likes}
                        </span>
                        <span className="meta-item">
                          <MessageCircle size={13} />
                          {post.comment_count || 0}
                        </span>
                      </div>
                    </div>

                    {post.cover_image && (
                      <div className="post-card-cover">
                        <img src={post.cover_image} alt={post.title} loading="lazy" />
                      </div>
                    )}
                  </Link>
                );
              })
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
