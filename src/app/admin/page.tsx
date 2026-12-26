'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Download, Link2, Monitor, PenSquare, Smartphone } from 'lucide-react';
import type { AnalyticsSummary } from '@/lib/types';
import { formatDateShort } from '@/lib/html';

interface OverviewData {
  stats: {
    total_posts: number;
    published_posts: number;
    scheduled_posts: number;
    draft_posts: number;
    protected_posts: number;
    total_views: number;
    total_likes: number;
    total_comments: number;
    pending_comments: number;
    gallery_count: number;
    link_count: number;
  };
  analytics?: AnalyticsSummary;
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
    visibility?: string;
    has_video: number;
    views: number;
    likes: number;
    published_at?: string;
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

  const analytics = data.analytics;
  const maxTrendPv = analytics
    ? Math.max(1, ...analytics.daily_trend.map((d) => d.pv))
    : 1;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 22 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem' }}>欢迎回来</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            图文、视频与音频文章均在这里统一创作与管理
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link href="/admin/posts/new" className="btn btn-primary">
            <PenSquare size={16} />
            <span>写新文章</span>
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
          <div className="stat-value">
            {data.stats.published_posts}
            {data.stats.scheduled_posts > 0 && (
              <span style={{ fontSize: '0.8rem', color: 'var(--accent)', marginLeft: 8 }}>
                +{data.stats.scheduled_posts} 定时
              </span>
            )}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">草稿 / 私密加密</div>
          <div className="stat-value">
            {data.stats.draft_posts}
            {data.stats.protected_posts > 0 && (
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginLeft: 8 }}>
                / {data.stats.protected_posts} 锁
              </span>
            )}
          </div>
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
          <div className="stat-label">友站链接</div>
          <div className="stat-value">{data.stats.link_count}</div>
        </div>
      </div>

      {/* Privacy-Friendly Visitor Analytics Card */}
      {analytics && (
        <div className="admin-card" style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <BarChart3 size={18} style={{ color: 'var(--accent)' }} />
              <span>访客统计（隐私友好 · 不记录访客隐私）</span>
            </strong>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>近 7 天趋势与设备分布</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-soft)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>今日访客（UV）</div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>
                {analytics.today_uv}
              </div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-soft)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>今日浏览（PV）</div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>
                {analytics.today_pv}
              </div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-soft)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>本月访客（UV）</div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>
                {analytics.month_uv}
              </div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--bg-soft)' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>本月浏览（PV）</div>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>
                {analytics.month_pv}
              </div>
            </div>
          </div>

          {/* Mobile vs Desktop Ratio Bar */}
          <div style={{ marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Smartphone size={14} style={{ color: 'var(--accent)' }} />
                手机端访问 {analytics.mobile_pct}%
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Monitor size={14} style={{ color: 'var(--text-muted)' }} />
                电脑端访问 {analytics.desktop_pct}%
              </span>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: 'var(--bg-soft)', overflow: 'hidden', display: 'flex' }}>
              <div
                style={{
                  width: `${analytics.mobile_pct}%`,
                  background: 'var(--accent)',
                  transition: 'width 0.35s ease',
                }}
              />
              <div
                style={{
                  width: `${analytics.desktop_pct}%`,
                  background: 'var(--border-strong)',
                  transition: 'width 0.35s ease',
                }}
              />
            </div>
          </div>

          {/* Lightweight 7-Day Trend Bar Chart */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${analytics.daily_trend.length}, 1fr)`,
              gap: 8,
              alignItems: 'end',
              height: 112,
              paddingTop: 18,
            }}
          >
            {analytics.daily_trend.map((day) => {
              const barPct = day.pv === 0 ? 4 : Math.max(12, Math.round((day.pv / maxTrendPv) * 100));
              return (
                <div
                  key={day.date}
                  title={`${day.date}：${day.pv} 次浏览 / ${day.uv} 位访客`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    height: '100%',
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{day.pv}</span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: 34,
                      height: `${barPct}%`,
                      minHeight: 4,
                      borderRadius: '6px 6px 2px 2px',
                      background: day.pv > 0 ? 'var(--accent)' : 'var(--border)',
                      opacity: day.pv > 0 ? 0.85 : 0.45,
                      transition: 'height 0.3s ease',
                    }}
                  />
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {day.date.slice(5)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.05rem' }}>最近编辑的文章</strong>
            <Link href="/admin/posts" style={{ fontSize: '0.84rem', color: 'var(--accent)' }}>
              全部文章 →
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.recentPosts.map((p) => {
              const isScheduled =
                p.status === 'published' && p.published_at && new Date(p.published_at).getTime() > Date.now();
              const statusText = isScheduled ? '定时发布' : p.status === 'published' ? '已发布' : '草稿';
              const visText =
                p.visibility === 'private' ? ' · 私密' : p.visibility === 'password' ? ' · 加密' : '';
              return (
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
                    <div style={{ fontWeight: 600, fontSize: '0.93rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                      {statusText}{visText} · {p.views} 阅读 · {p.likes} 赞
                    </div>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {formatDateShort(p.updated_at)}
                  </span>
                </Link>
              );
            })}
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

