'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Edit3, ExternalLink, EyeOff, Lock, PenSquare, Pin, Share2, Trash2 } from 'lucide-react';
import type { Post } from '@/lib/types';
import { formatDateCN, formatDateShort } from '@/lib/html';
import { detectShareEnv } from '@/lib/sharePoster';
import { WeChatShareModal } from '@/components/WeChatShareModal';

type AdminPostFilter = 'all' | 'published' | 'scheduled' | 'draft' | 'private';

function formatScheduleLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminPostsPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState<AdminPostFilter>('all');
  const [sharePost, setSharePost] = useState<Post | null>(null);
  const [shareMode, setShareMode] = useState<'poster' | 'wechat-guide'>('poster');
  const [siteName, setSiteName] = useState('暖灯札记');
  const [siteUrl, setSiteUrl] = useState('https://blog.bh9fdz.cn');

  const loadPosts = async () => {
    const q = filter === 'all' ? '' : `?status=${filter}`;
    const res = await fetch(`/api/admin/posts${q}`, { cache: 'no-store' });
    const data = await res.json();
    setPosts(data.posts || []);
  };

  useEffect(() => {
    loadPosts();
  }, [filter]);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.site_name) setSiteName(d.settings.site_name);
        if (d.settings?.site_url) setSiteUrl(d.settings.site_url);
      })
      .catch(() => {});
  }, []);

  const handleDelete = async (id: number, title: string) => {
    if (!window.confirm(`确定要删除文章「${title}」吗？删除后无法恢复。`)) return;
    await fetch(`/api/admin/posts/${id}`, { method: 'DELETE' });
    loadPosts();
  };

  const handleQuickShare = (p: Post) => {
    const env = detectShareEnv();
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/posts/${encodeURIComponent(p.slug)}`
        : `${siteUrl.replace(/\/+$/, '')}/posts/${encodeURIComponent(p.slug)}`;

    if (env.isWeChat) {
      setShareMode('wechat-guide');
      setSharePost(p);
      return;
    }
    if (env.isIOS && env.canShareLink) {
      navigator
        .share({
          title: p.title,
          text: p.excerpt || p.title,
          url,
        })
        .catch((err: unknown) => {
          if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
            return;
          }
          setShareMode('poster');
          setSharePost(p);
        });
      return;
    }
    setShareMode('poster');
    setSharePost(p);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>文章管理</h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            随时编辑、定时发布、加密私密文章，或一键生成朋友圈分享海报
          </p>
        </div>
        <Link href="/admin/posts/new" className="btn btn-primary">
          <PenSquare size={16} />
          <span>写新文章</span>
        </Link>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {[
          { k: 'all', label: '全部' },
          { k: 'published', label: '已发布' },
          { k: 'scheduled', label: '定时发布' },
          { k: 'draft', label: '草稿箱' },
          { k: 'private', label: '私密 / 加密' },
        ].map((tab) => (
          <button
            key={tab.k}
            type="button"
            className={`pill ${filter === tab.k ? 'active' : ''}`}
            onClick={() => setFilter(tab.k as AdminPostFilter)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {posts.length === 0 ? (
          <div className="admin-card" style={{ textAlign: 'center', padding: 42, color: 'var(--text-muted)' }}>
            该分类下暂无文章，点击右上角「写新文章」开始创作吧。
          </div>
        ) : (
          posts.map((p) => {
            const isScheduled =
              p.status === 'published' && new Date(p.published_at).getTime() > Date.now();
            const isPrivate = p.visibility === 'private';
            const isPassword = p.visibility === 'password';
            const canShare = p.status === 'published' && !isScheduled && !isPrivate;

            return (
              <div
                key={p.id}
                className="admin-card"
                style={{
                  padding: '16px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 14,
                }}
              >
                <div style={{ minWidth: 220, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    {isScheduled ? (
                      <span className="badge badge-accent">
                        <Clock size={11} /> 定时 {formatScheduleLabel(p.published_at)}
                      </span>
                    ) : (
                      <span className={`badge ${p.status === 'published' ? 'badge-accent' : ''}`}>
                        {p.status === 'published' ? '已发布' : '草稿'}
                      </span>
                    )}
                    {isPassword ? (
                      <span className="badge">
                        <Lock size={11} /> 密码访问
                      </span>
                    ) : null}
                    {isPrivate ? (
                      <span className="badge">
                        <EyeOff size={11} /> 仅自己可见
                      </span>
                    ) : null}
                    {p.is_pinned ? (
                      <span className="badge">
                        <Pin size={11} /> 置顶
                      </span>
                    ) : null}
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.05rem', marginBottom: 4 }}>
                    {p.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    更新于 {formatDateShort(p.updated_at)} · {p.views} 阅读 · {p.likes} 点赞 · {p.comment_count || 0} 评论
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {canShare && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleQuickShare(p)}
                    >
                      <Share2 size={14} />
                      <span>发朋友圈</span>
                    </button>
                  )}
                  <Link
                    href={`/posts/${encodeURIComponent(p.slug)}`}
                    target="_blank"
                    className="btn btn-soft btn-sm"
                  >
                    <ExternalLink size={14} />
                    <span>{canShare ? '查看' : '预览'}</span>
                  </Link>
                  <Link href={`/admin/posts/${p.id}`} className="btn btn-soft btn-sm">
                    <Edit3 size={14} />
                    <span>编辑</span>
                  </Link>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(p.id, p.title)}
                  >
                    <Trash2 size={14} />
                    <span>删除</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {sharePost && (
        <WeChatShareModal
          open={true}
          onClose={() => setSharePost(null)}
          title={sharePost.title}
          excerpt={sharePost.excerpt}
          coverImage={sharePost.cover_image}
          articleUrl={
            typeof window !== 'undefined'
              ? `${window.location.origin}/posts/${encodeURIComponent(sharePost.slug)}`
              : `${siteUrl.replace(/\/+$/, '')}/posts/${encodeURIComponent(sharePost.slug)}`
          }
          siteName={siteName}
          dateLabel={formatDateCN(sharePost.published_at)}
          initialMode={shareMode}
        />
      )}
    </div>
  );
}
