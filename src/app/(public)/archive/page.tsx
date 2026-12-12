import React from 'react';
import Link from 'next/link';
import { Video } from 'lucide-react';
import { getAllTags, getCategoriesWithCount, getPublishedPosts } from '@/lib/db';
import { formatDateShort } from '@/lib/html';

export const dynamic = 'force-dynamic';

export default function ArchivePage() {
  const posts = getPublishedPosts();
  const categories = getCategoriesWithCount(true);
  const tags = getAllTags();

  const byYear = new Map<string, typeof posts>();
  for (const post of posts) {
    const year = post.published_at.slice(0, 4) || '其他';
    const list = byYear.get(year) || [];
    list.push(post);
    byYear.set(year, list);
  }

  return (
    <div className="reading-container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.8rem', marginBottom: 8 }}>时间线与归档</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: 28 }}>
        共收录 {posts.length} 篇文章，按时间与标签整理留存。
      </p>

      {/* Categories & Tags Cloud */}
      <div className="admin-card" style={{ marginBottom: 32 }}>
        <div style={{ marginBottom: 14 }}>
          <strong style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>栏目分类</strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {categories.map((c) => (
              <Link key={c.id} href={`/?category=${encodeURIComponent(c.slug)}`} className="pill">
                {c.name} ({c.post_count || 0})
              </Link>
            ))}
          </div>
        </div>
        {tags.length > 0 && (
          <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <strong style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>热门标签</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {tags.map((t) => (
                <Link key={t.name} href={`/?tag=${encodeURIComponent(t.name)}`} className="badge" style={{ padding: '5px 12px' }}>
                  #{t.name} · {t.count}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Year Timeline */}
      {Array.from(byYear.entries()).map(([year, yearPosts]) => (
        <section key={year} style={{ marginBottom: 32 }}>
          <h2
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: '1.35rem',
              color: 'var(--accent)',
              marginBottom: 14,
              paddingBottom: 6,
              borderBottom: '1px solid var(--border)',
            }}
          >
            {year} 年 <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 400 }}>({yearPosts.length} 篇)</span>
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {yearPosts.map((p) => (
              <Link
                key={p.id}
                href={`/posts/${encodeURIComponent(p.slug)}`}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  gap: 14,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border)',
                }}
              >
                <span style={{ fontFamily: 'var(--font-serif)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span>{p.title}</span>
                  {p.has_video ? <Video size={14} style={{ color: 'var(--success)', flexShrink: 0 }} /> : null}
                </span>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {formatDateShort(p.published_at).slice(5)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
