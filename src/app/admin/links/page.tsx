'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { FriendLink } from '@/lib/types';

export default function AdminLinksPage() {
  const [links, setLinks] = useState<FriendLink[]>([]);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🔗');
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch('/api/admin/links', { cache: 'no-store' });
    const data = await res.json();
    setLinks(data.links || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        url,
        description,
        icon,
        sort_order: links.length + 1,
        is_active: 1,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || '添加失败');
      return;
    }
    setName('');
    setUrl('');
    setDescription('');
    setIcon('🔗');
    load();
  };

  const handleToggle = async (link: FriendLink) => {
    await fetch('/api/admin/links', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...link, is_active: link.is_active ? 0 : 1 }),
    });
    load();
  };

  const handleDelete = async (id: number, linkName: string) => {
    if (!window.confirm(`确定删除友站「${linkName}」吗？`)) return;
    await fetch(`/api/admin/links?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: 6 }}>主页友站链接管理</h1>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        这里添加的链接会直接显示在博客首页下方的「友站与常用链接」区域
      </p>

      <form className="admin-card" onSubmit={handleAdd} style={{ marginBottom: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="form-grid">
          <input
            type="text"
            className="input"
            placeholder="友站名称 *（例如：小沟则论坛）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            className="input"
            placeholder="网站地址 *（例如：https://bbs.guoclub.com）"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>
        <div className="form-grid">
          <input
            type="text"
            className="input"
            placeholder="一句话简介（选填）"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            type="text"
            className="input"
            placeholder="小图标（可填 Emoji 如 🌐、📚 或图标网址）"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
          />
        </div>
        {error && <p style={{ color: 'var(--danger)', fontSize: '0.86rem' }}>{error}</p>}
        <div>
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={15} />
            <span>添加到首页友站</span>
          </button>
        </div>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {links.map((link) => (
          <div
            key={link.id}
            className="admin-card"
            style={{
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              opacity: link.is_active ? 1 : 0.6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="friend-icon">
                {link.icon && (link.icon.startsWith('/') || link.icon.startsWith('http')) ? (
                  <img src={link.icon} alt={link.name} />
                ) : (
                  <span>{link.icon || link.name.slice(0, 1)}</span>
                )}
              </div>
              <div>
                <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{link.name}</span>
                  <span className="badge">{link.is_active ? '首页显示中' : '已隐藏'}</span>
                </div>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: '0.82rem', color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  {link.url}
                  <ExternalLink size={12} />
                </a>
                {link.description && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 2 }}>{link.description}</p>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => handleToggle(link)}>
                {link.is_active ? '暂时隐藏' : '恢复显示'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(link.id, link.name)}>
                <Trash2 size={14} />
                <span>删除</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
