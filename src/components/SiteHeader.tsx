'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useTheme } from './ThemeProvider';
import type { Post } from '@/lib/types';

interface SiteHeaderProps {
  siteName: string;
  avatar: string;
}

const NAV_ITEMS = [
  { href: '/', label: '首页' },
  { href: '/about', label: '关于我' },
];

export function SiteHeader({ siteName, avatar }: SiteHeaderProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Post[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
    setResults([]);
  };

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSearch();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        const data = await res.json();
        setResults(data.results || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand-link">
            <img src={avatar || '/images/seed/avatar.jpg'} alt={siteName} className="brand-avatar" />
            <span>{siteName}</span>
          </Link>

          <nav className="desktop-nav" aria-label="主导航">
            {NAV_ITEMS.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href} className={`nav-link ${active ? 'active' : ''}`}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSearchOpen(true)}
              aria-label="站内搜索"
              title="搜索文章"
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="切换日间或夜间护眼模式"
              title={theme === 'light' ? '切换到夜间护眼模式' : '切换到日间阅读模式'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="展开导航菜单"
            >
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
          {NAV_ITEMS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} className={active ? 'active' : ''}>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      {searchOpen && (
        <div className="modal-backdrop" onClick={closeSearch}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem' }}>站内搜索</strong>
              <button type="button" className="icon-btn" onClick={closeSearch} aria-label="关闭搜索">
                <X size={17} />
              </button>
            </div>
            <input
              type="search"
              autoFocus
              className="input"
              placeholder="输入关键词搜文章标题、标签或正文..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {searching && <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>正在搜索...</p>}
              {!searching && query.trim() && results.length === 0 && (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>没有找到相关文章，换个关键词试试吧。</p>
              )}
              {results.map((post) => (
                <Link
                  key={post.id}
                  href={`/posts/${encodeURIComponent(post.slug)}`}
                  onClick={closeSearch}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: 'var(--bg-soft)',
                    border: '1px solid var(--border)',
                    display: 'block',
                  }}
                >
                  <div style={{ fontWeight: 600, fontFamily: 'var(--font-serif)', marginBottom: 4 }}>
                    <span>{post.title}</span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {post.excerpt}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
