'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, Lock } from 'lucide-react';

interface PostPasswordGateProps {
  slug: string;
  title: string;
  passwordHint?: string;
}

export function PostPasswordGate({ slug, title, passwordHint }: PostPasswordGateProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('请输入阅读密码');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '密码不正确，请重试');
        return;
      }
      router.refresh();
    } catch {
      setError('网络开了小差，请稍后再试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="article-layout no-toc">
      <div style={{ minWidth: 0 }}>
        <div style={{ marginBottom: 18 }}>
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

        <div className="password-gate-card">
          <div className="password-gate-icon" aria-hidden="true">
            <Lock size={24} />
          </div>
          <h1 className="password-gate-title">{title}</h1>
          <p className="password-gate-desc">这篇文章已开启密码保护，请输入密码后阅读。</p>

          {passwordHint ? (
            <div className="password-gate-hint">提示：{passwordHint}</div>
          ) : null}

          <form onSubmit={handleSubmit} className="password-gate-form">
            <input
              type="password"
              className="input"
              placeholder="请输入访问密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
            {error && (
              <div style={{ color: 'var(--danger)', fontSize: '0.86rem', textAlign: 'left' }}>
                {error}
              </div>
            )}
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%' }}>
              <KeyRound size={16} />
              <span>{loading ? '验证中...' : '解锁阅读'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
