'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Category } from '@/lib/types';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch('/api/admin/categories', { cache: 'no-store' });
    const data = await res.json();
    setCategories(data.categories || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description, sort_order: categories.length + 1 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || '添加失败');
      return;
    }
    setName('');
    setDescription('');
    load();
  };

  const handleDelete = async (id: number, catName: string) => {
    if (!window.confirm(`确定删除栏目「${catName}」吗？（该栏目下的文章不会被删除）`)) return;
    await fetch(`/api/admin/categories?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: 6 }}>栏目分类管理</h1>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        自由增减博客首页的文章分类栏目
      </p>

      <form className="admin-card" onSubmit={handleAdd} style={{ marginBottom: 20 }}>
        <div className="form-grid">
          <input
            type="text"
            className="input"
            placeholder="新栏目名称（例如：摄影日记）"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            className="input"
            placeholder="简短介绍（选填）"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 10 }}>{error}</p>}
        <button type="submit" className="btn btn-primary btn-sm">
          <Plus size={15} />
          <span>添加新栏目</span>
        </button>
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {categories.map((c) => (
          <div
            key={c.id}
            className="admin-card"
            style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
          >
            <div>
              <strong style={{ fontSize: '1rem' }}>{c.name}</strong>
              <span className="badge" style={{ marginLeft: 8 }}>{c.post_count || 0} 篇文章</span>
              {c.description && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>{c.description}</p>
              )}
            </div>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(c.id, c.name)}>
              <Trash2 size={14} />
              <span>删除</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
