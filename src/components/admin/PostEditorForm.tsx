'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, Image as ImageIcon, Save, Send, Share2 } from 'lucide-react';
import type { Category, Post } from '@/lib/types';
import { formatDateCN } from '@/lib/html';
import { RichTextEditor } from './RichTextEditor';
import { WeChatShareModal } from '@/components/WeChatShareModal';

interface PostEditorFormProps {
  initialPost?: Post | null;
}

export function PostEditorForm({ initialPost }: PostEditorFormProps) {
  const router = useRouter();
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [siteName, setSiteName] = useState('暖灯札记');
  const [siteUrl, setSiteUrl] = useState('https://www.bh9fdz.cn');

  const [postId, setPostId] = useState<number | null>(initialPost?.id || null);
  const [title, setTitle] = useState(initialPost?.title || '');
  const [slug, setSlug] = useState(initialPost?.slug || '');
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || '');
  const [coverImage, setCoverImage] = useState(initialPost?.cover_image || '');
  const [contentHtml, setContentHtml] = useState(initialPost?.content_html || '');
  const [categoryId, setCategoryId] = useState<string>(initialPost?.category_id ? String(initialPost.category_id) : '');
  const [tagsText, setTagsText] = useState((initialPost?.tags || []).join('，'));
  const [isPinned, setIsPinned] = useState(Boolean(initialPost?.is_pinned));
  const [status, setStatus] = useState<'draft' | 'published'>(initialPost?.status || 'draft');

  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    fetch('/api/admin/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || []))
      .catch(() => {});
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.site_name) setSiteName(d.settings.site_name);
        if (d.settings?.site_url) setSiteUrl(d.settings.site_url);
      })
      .catch(() => {});
  }, []);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        setCoverImage(data.url);
      } else {
        setError(data.error || '封面上传失败');
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    setError('');
    setMessage('');
    if (!title.trim()) {
      setError('请先填写文章标题');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim(),
        cover_image: coverImage.trim(),
        content_html: contentHtml,
        category_id: categoryId ? Number(categoryId) : null,
        tags: tagsText,
        is_pinned: isPinned,
        status: targetStatus,
      };

      const url = postId ? `/api/admin/posts/${postId}` : '/api/admin/posts';
      const method = postId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '保存失败');
        return;
      }

      const saved: Post = data.post;
      setPostId(saved.id);
      setSlug(saved.slug);
      setStatus(saved.status);
      setMessage(
        targetStatus === 'published'
          ? '文章已成功发布上线！你可以直接点击右侧按钮生成朋友圈海报。'
          : '草稿已安全保存，随时可以回来继续写。'
      );

      if (!initialPost && saved.id) {
        router.replace(`/admin/posts/${saved.id}`);
      }
    } catch {
      setError('网络异常，请重试');
    } finally {
      setSaving(false);
    }
  };

  const articleUrl =
    typeof window !== 'undefined' && slug
      ? `${window.location.origin}/posts/${encodeURIComponent(slug)}`
      : `${siteUrl.replace(/\/+$/, '')}/posts/${encodeURIComponent(slug)}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>
            {postId ? '编辑文章' : '写新文章'}
          </h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            像写公众号一样自由排版，支持插图与插入手机短视频
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {status === 'published' && slug && (
            <>
              <button type="button" className="btn btn-soft" onClick={() => setShareOpen(true)}>
                <Share2 size={15} />
                <span>发朋友圈海报</span>
              </button>
              <Link href={`/posts/${encodeURIComponent(slug)}`} target="_blank" className="btn btn-soft">
                <ExternalLink size={15} />
                <span>查看文章</span>
              </Link>
            </>
          )}
          <button
            type="button"
            className="btn btn-soft"
            disabled={saving}
            onClick={() => handleSave('draft')}
          >
            <Save size={15} />
            <span>存为草稿</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => handleSave('published')}
          >
            <Send size={15} />
            <span>{saving ? '保存中...' : status === 'published' ? '更新已发布文章' : '立即发布'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', borderRadius: 10, background: 'rgba(192,57,43,0.1)', color: 'var(--danger)', fontSize: '0.9rem' }}>
          {error}
        </div>
      )}

      {message && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(47,125,87,0.12)',
            color: 'var(--success)',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={17} />
            {message}
          </span>
          {status === 'published' && slug && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setShareOpen(true)}>
              <Share2 size={14} />
              <span>立即生成朋友圈分享海报</span>
            </button>
          )}
        </div>
      )}

      <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <input
          type="text"
          className="input"
          placeholder="请输入文章标题..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ fontSize: '1.25rem', fontFamily: 'var(--font-serif)', fontWeight: 700, padding: '14px 16px' }}
        />

        <div className="form-grid">
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              所属栏目
            </label>
            <select className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">暂不分类</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              文章标签（用逗号分隔，例如：随笔，旅行，摄影）
            </label>
            <input
              type="text"
              className="input"
              placeholder="例如：生活记录，读书，短视频"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            封面图片（展示在首页卡片和朋友圈海报顶部，选填）
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => coverInputRef.current?.click()}
              disabled={uploadingCover}
            >
              <ImageIcon size={15} />
              <span>{uploadingCover ? '正在上传...' : '上传封面图'}</span>
            </button>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={handleCoverUpload}
              style={{ display: 'none' }}
            />
            <input
              type="text"
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="上传后自动填入，也可粘贴图片地址"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
            />
            {coverImage && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCoverImage('')}>
                移除封面
              </button>
            )}
          </div>
          {coverImage && (
            <img
              src={coverImage}
              alt="封面预览"
              style={{ marginTop: 10, maxHeight: 160, borderRadius: 10, border: '1px solid var(--border)' }}
            />
          )}
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            文章简介（留空会自动截取正文前 140 字，也会用在朋友圈海报上）
          </label>
          <textarea
            className="textarea"
            style={{ minHeight: 72 }}
            placeholder="用一两句话概括这篇文章的内容..."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
          />
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.92rem' }}>
          <input
            type="checkbox"
            checked={isPinned}
            onChange={(e) => setIsPinned(e.target.checked)}
            style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
          />
          <span>在首页置顶推荐这篇文章</span>
        </label>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 8 }}>
            正文内容（点击「插入图片」或「插入视频」可直接在正文中插入照片与视频）
          </label>
          <RichTextEditor value={contentHtml} onChange={setContentHtml} />
        </div>
      </div>

      {slug && (
        <WeChatShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title={title || '新文章'}
          excerpt={excerpt}
          coverImage={coverImage}
          articleUrl={articleUrl}
          siteName={siteName}
          dateLabel={formatDateCN(new Date().toISOString())}
        />
      )}
    </div>
  );
}
