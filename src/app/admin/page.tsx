'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, Film, Link2, PenSquare, Video } from 'lucide-react';
import { formatDateShort } from '@/lib/html';

interface OverviewData {
  stats: {
    total_posts: number;
    published_posts: number;
    draft_posts: number;
    total_views: number;
    total_likes: number;
    total_comments: number;
    pending_comments: number;
    gallery_count: number;
    link_count: number;
  };
  recentComments: Array<{
    id: number;
    author_name: string;
    content: string;
    status: string;
    post_title: string;
    created_at: string;
  }>;
  recentPosts: Array<{
    id: number;
    title: string;
    slug: string;
    status: string;
    has_video: number;
    views: number;
    likes: number;
    updated_at: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data) {
    return <p style={{ color: 'var(--text-muted)' }}>正在加载工作台数据...</p>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem' }}>欢迎回来</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            这里是你的一站式零代码创作与网站管理中心
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link href="/admin/posts/new" className="btn btn-primary">
            <PenSquare size={16} />
            <span>写新文章</span>
          </Link>
          <Link href="/admin/gallery" className="btn btn-soft">
            <Film size={16} />
            <span>发照片/视频</span>
          </Link>
          <Link href="/admin/links" className="btn btn-soft">
            <Link2 size={16} />
            <span>管友站链接</span>
          </Link>
          <a href="/api/admin/backup" className="btn btn-soft">
            <Download size={16} />
            <span>一键下载全站备份</span>
          </a>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">已发布文章</div>
          <div className="stat-value">{data.stats.published_posts}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">草稿箱</div>
          <div className="stat-value">{data.stats.draft_posts}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">累计阅读</div>
          <div className="stat-value">{data.stats.total_views}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">收获点赞</div>
          <div className="stat-value">{data.stats.total_likes}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">读者留言</div>
          <div className="stat-value">
            {data.stats.total_comments}
            {data.stats.pending_comments > 0 && (
              <span style={{ fontSize: '0.85rem', color: 'var(--accent)', marginLeft: 8 }}>
                ({data.stats.pending_comments} 待审)
              </span>
            )}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">光影与友站</div>
          <div className="stat-value">
            {data.stats.gallery_count} / {data.stats.link_count}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem' }}>最近编辑的文章</strong>
            <Link href="/admin/posts" style={{ fontSize: '0.84rem', color: 'var(--accent)' }}>
              全部文章 →
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.recentPosts.map((p) => (
              <Link
                key={p.id}
                href={`/admin/posts/${p.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-soft)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.93rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</span>
                    {p.has_video ? <Video size={13} style={{ color: 'var(--success)', flexShrink: 0 }} /> : null}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {p.status === 'published' ? '已发布' : '草稿'} · {p.views} 阅读 · {p.likes} 赞
                  </div>
                </div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {formatDateShort(p.updated_at)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem' }}>最新读者留言</strong>
            <Link href="/admin/comments" style={{ fontSize: '0.84rem', color: 'var(--accent)' }}>
              去回复/审核 →
            </Link>
          </div>
          {data.recentComments.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>暂无留言</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {data.recentComments.map((cm) => (
                <div key={cm.id} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-soft)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                    <strong>{cm.author_name}</strong>
                    <span style={{ color: cm.status === 'pending' ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {cm.status === 'pending' ? '待审核' : formatDateShort(cm.created_at)}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{cm.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
