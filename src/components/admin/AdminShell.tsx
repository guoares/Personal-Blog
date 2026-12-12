'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  MessageSquare,
  PenSquare,
  Settings,
} from 'lucide-react';

const ADMIN_NAV = [
  { href: '/admin', label: '概览看板', icon: LayoutDashboard },
  { href: '/admin/posts/new', label: '写新文章', icon: PenSquare },
  { href: '/admin/posts', label: '文章管理', icon: FileText },
  { href: '/admin/categories', label: '栏目分类', icon: FolderOpen },
  { href: '/admin/gallery', label: '光影与视频', icon: ImageIcon },
  { href: '/admin/links', label: '友站链接', icon: Link2 },
  { href: '/admin/comments', label: '读者评论', icon: MessageSquare },
  { href: '/admin/settings', label: '网站设置与备份', icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/admin/auth', { cache: 'no-store' });
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
    } catch {
      setAuthenticated(false);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || '登录失败');
        return;
      }
      setAuthenticated(true);
      setPassword('');
    } catch {
      setLoginError('网络异常，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    setAuthenticated(false);
  };

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        正在检查登录状态...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div className="admin-card" style={{ width: '100%', maxWidth: 400, padding: 30 }}>
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12,
              }}
            >
              <Lock size={22} />
            </div>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.4rem', marginBottom: 4 }}>
              博客管理后台
            </h1>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              登录后即可写文章、传视频、管理评论与网站信息
            </p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                管理员账号
              </label>
              <input
                type="text"
                className="input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                登录密码
              </label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                autoFocus
                required
              />
            </div>

            {loginError && <p style={{ color: 'var(--danger)', fontSize: '0.86rem' }}>{loginError}</p>}

            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 4 }} disabled={submitting}>
              {submitting ? '正在登录...' : '登录后台'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: 18 }}>
            <Link href="/" style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              ← 返回博客首页
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div style={{ padding: '4px 10px 14px', fontFamily: 'var(--font-serif)', fontWeight: 700, fontSize: '1.08rem' }}>
          博主工作台
        </div>
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/admin'
              ? pathname === '/admin'
              : item.href === '/admin/posts'
              ? pathname === '/admin/posts' || (pathname.startsWith('/admin/posts/') && pathname !== '/admin/posts/new')
              : pathname === item.href;
          return (
            <Link key={item.href} href={item.href} className={`admin-nav-item ${active ? 'active' : ''}`}>
              <Icon size={17} />
              <span>{item.label}</span>
            </Link>
          );
        })}

        <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Link href="/" target="_blank" className="admin-nav-item">
            <ExternalLink size={16} />
            <span>查看博客前台</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="admin-nav-item"
            style={{ border: 0, background: 'transparent', cursor: 'pointer', textAlign: 'left', width: '100%' }}
          >
            <LogOut size={16} />
            <span>退出登录</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">{children}</main>
    </div>
  );
}
