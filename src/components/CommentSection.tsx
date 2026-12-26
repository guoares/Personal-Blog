'use client';

import React, { useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import type { Comment } from '@/lib/types';
import { formatDateShort } from '@/lib/html';

interface CommentSectionProps {
  slug: string;
  initialComments: Comment[];
  requireApproval: boolean;
}

export function CommentSection({ slug, initialComments, requireApproval }: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [authorName, setAuthorName] = useState('');
  const [authorEmail, setAuthorEmail] = useState('');
  const [content, setContent] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!authorName.trim() || !content.trim()) {
      setError('请填写昵称和留言内容');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(slug)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author_name: authorName,
          author_email: authorEmail,
          content,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '提交失败，请稍后重试');
        return;
      }

      setContent('');
      if (data.status === 'pending') {
        setNotice('留言已提交，博主审核通过后会展示在这里，感谢你的来信！');
      } else if (data.comment) {
        setComments((prev) => [...prev, data.comment]);
        setNotice('留言成功！感谢你的温暖足迹。');
      }
    } catch {
      setError('网络好像开了小差，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="comments" className="comments-section">
      <div className="section-heading">
        <h2>
          <MessageCircle size={19} style={{ color: 'var(--accent)' }} />
          <span>读者留言（{comments.length}）</span>
        </h2>
        <span>无需注册，欢迎畅所欲言</span>
      </div>

      <form className="comment-form" onSubmit={handleSubmit}>
        <div className="form-grid">
          <input
            type="text"
            className="input"
            placeholder="你的昵称 *"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            maxLength={40}
            required
          />
          <input
            type="email"
            className="input"
            placeholder="联系邮箱（选填，不会公开展示）"
            value={authorEmail}
            onChange={(e) => setAuthorEmail(e.target.value)}
            maxLength={100}
          />
        </div>
        {/* Hidden anti-spam honeypot */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          style={{ position: 'absolute', left: '-9999px', opacity: 0 }}
        />
        <textarea
          className="textarea"
          placeholder={requireApproval ? '写下你的想法（开启了审核模式，博主确认后显示）...' : '写下你的阅读感受或想对博主说的话...'}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={1200}
          required
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 10, flexWrap: 'wrap' }}>
          <div style={{ fontSize: '0.84rem' }}>
            {error && <span style={{ color: 'var(--danger)' }}>{error}</span>}
            {notice && <span style={{ color: 'var(--success)' }}>{notice}</span>}
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Send size={15} />
            <span>{submitting ? '正在发送...' : '发表留言'}</span>
          </button>
        </div>
      </form>

      {comments.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '18px 0', fontSize: '0.92rem' }}>
          还没有人留言，来做第一个留下温暖脚印的人吧。
        </p>
      ) : (
        <div>
          {(() => {
            const byId = new Set(comments.map((c) => c.id));
            const childrenMap = new Map<number, Comment[]>();
            const roots: Comment[] = [];

            for (const cm of comments) {
              if (cm.parent_id && byId.has(cm.parent_id)) {
                const list = childrenMap.get(cm.parent_id) || [];
                list.push(cm);
                childrenMap.set(cm.parent_id, list);
              } else {
                roots.push(cm);
              }
            }

            const renderItem = (cm: Comment, isNested = false) => (
              <div
                key={cm.id}
                className={`comment-item ${cm.is_admin_reply || isNested ? 'admin-reply' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.94rem' }}>{cm.author_name}</strong>
                    {cm.is_admin_reply ? (
                      <span className="badge badge-accent">博主回复</span>
                    ) : null}
                  </div>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {formatDateShort(cm.created_at)}
                  </span>
                </div>
                <p style={{ fontSize: '0.95rem', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{cm.content}</p>
              </div>
            );

            return roots.map((root) => (
              <React.Fragment key={root.id}>
                {renderItem(root, false)}
                {(childrenMap.get(root.id) || []).map((reply) => renderItem(reply, true))}
              </React.Fragment>
            ));
          })()}
        </div>
      )}
    </section>
  );
}

