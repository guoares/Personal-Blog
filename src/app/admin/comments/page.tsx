'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Reply, Trash2 } from 'lucide-react';
import type { Comment } from '@/lib/types';
import { formatDateShort } from '@/lib/html';

export default function AdminCommentsPage() {
  const [comments, setComments] = useState<Comment[]>([]);
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');

  const load = async () => {
    const res = await fetch('/api/admin/comments', { cache: 'no-store' });
    const data = await res.json();
    setComments(data.comments || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (id: number) => {
    await fetch('/api/admin/comments', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'approved' }),
    });
    load();
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('确定删除这条留言吗？')) return;
    await fetch(`/api/admin/comments?id=${id}`, { method: 'DELETE' });
    load();
  };

  const handleReplySubmit = async (cm: Comment) => {
    if (!replyText.trim()) return;
    await fetch('/api/admin/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        post_id: cm.post_id,
        parent_id: cm.id,
        content: replyText.trim(),
      }),
    });
    setReplyText('');
    setReplyingId(null);
    load();
  };

  return (
    <div>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: 6 }}>读者评论管理</h1>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        审核新留言、使用「博主回复」徽章互动，或一键清理垃圾评论
      </p>

      {comments.length === 0 ? (
        <div className="admin-card" style={{ textAlign: 'center', padding: 42, color: 'var(--text-muted)' }}>
          暂时还没有读者留言。
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {comments.map((cm) => (
            <div key={cm.id} className="admin-card" style={{ padding: '16px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong>{cm.author_name}</strong>
                  {cm.is_admin_reply ? <span className="badge badge-accent">博主回复</span> : null}
                  {cm.status === 'pending' && (
                    <span className="badge" style={{ background: 'rgba(183,83,51,0.16)', color: 'var(--accent)' }}>
                      待审核
                    </span>
                  )}
                  {cm.author_email && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>({cm.author_email})</span>
                  )}
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {formatDateShort(cm.created_at)}
                </span>
              </div>

              {cm.post_title && (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                  所属文章：
                  <Link href={`/posts/${encodeURIComponent(cm.post_slug || '')}`} target="_blank" style={{ color: 'var(--accent)' }}>
                    {cm.post_title}
                  </Link>
                </div>
              )}

              <p style={{ fontSize: '0.94rem', lineHeight: 1.7, marginBottom: 12, whiteSpace: 'pre-wrap' }}>
                {cm.content}
              </p>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {cm.status === 'pending' && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApprove(cm.id)}>
                    <Check size={14} />
                    <span>通过审核</span>
                  </button>
                )}
                {!cm.is_admin_reply && (
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => setReplyingId(replyingId === cm.id ? null : cm.id)}
                  >
                    <Reply size={14} />
                    <span>博主回复</span>
                  </button>
                )}
                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(cm.id)}>
                  <Trash2 size={14} />
                  <span>删除</span>
                </button>
              </div>

              {replyingId === cm.id && (
                <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="input"
                    style={{ flex: 1, minWidth: 220 }}
                    placeholder={`以博主身份回复 ${cm.author_name}...`}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleReplySubmit(cm)}>
                    发送回复
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
