import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Calendar, Eye, Heart, Link2, MessageCircle, Pin, Video } from 'lucide-react';
import { getCategoriesWithCount, getFriendLinks, getPublishedPosts, getSiteSettings } from '@/lib/db';
import { estimateReadingMinutes, formatDateShort } from '@/lib/html';

export const dynamic = 'force-dynamic';

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tag?: string }>;
}) {
  const params = await searchParams;
  const settings = getSiteSettings();
  const categories = getCategoriesWithCount(true);
  const posts = getPublishedPosts({
    categorySlug: params.category || undefined,
    tag: params.tag || undefined,
  });
  const friendLinks = getFriendLinks(true);

  return (
    <div className="container">
      {/* Warm Blogger Hero Card */}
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
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter Pills */}
      <nav className="category-bar" aria-label="文章栏目筛选">
        <Link href="/" className={`pill ${!params.category && !params.tag ? 'active' : ''}`}>
          全部文章
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/?category=${encodeURIComponent(cat.slug)}`}
            className={`pill ${params.category === cat.slug ? 'active' : ''}`}
          >
            <span>{cat.name}</span>
            <span style={{ opacity: 0.7, fontSize: '0.78rem' }}>{cat.post_count || 0}</span>
          </Link>
        ))}
      </nav>

      {/* Posts Feed */}
      <section className="posts-list" aria-label="文章列表">
        {posts.length === 0 ? (
          <div className="admin-card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
            该分类下暂时还没有文章，去其他栏目看看吧。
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
                    <div className="post-badges">
                      {post.is_pinned ? (
                        <span className="badge badge-accent">
                          <Pin size={12} />
                          <span>置顶精选</span>
                        </span>
                      ) : null}
                      {post.category_name && <span className="badge">{post.category_name}</span>}
                      {post.has_video ? (
                        <span className="badge badge-video">
                          <Video size={12} />
                          <span>含视频</span>
                        </span>
                      ) : null}
                    </div>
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

      {/* Homepage Friend Links Section */}
      {friendLinks.length > 0 && (
        <section className="friends-section" aria-label="友站链接">
          <div className="section-heading">
            <h2>
              <Link2 size={18} style={{ color: 'var(--accent)' }} />
              <span>友站与常用链接</span>
            </h2>
            <span>常去逛逛的好地方</span>
          </div>
          <div className="friends-grid">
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
        </section>
      )}
    </div>
  );
}
