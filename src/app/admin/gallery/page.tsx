'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Play, Plus, Trash2, Upload } from 'lucide-react';
import type { GalleryItem } from '@/lib/types';

export default function AdminGalleryPage() {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('日常光影');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const mediaInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    const res = await fetch('/api/admin/gallery', { cache: 'no-store' });
    const data = await res.json();
    setItems(data.items || []);
  };

  useEffect(() => {
    load();
  }, []);

  const uploadFile = async (file: File, target: 'media' | 'poster') => {
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '上传失败');
        return;
      }
      if (target === 'media') {
        setMediaUrl(data.url);
        setMediaType(data.media_type === 'video' ? 'video' : 'image');
      } else {
        setPosterUrl(data.url);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim() || !mediaUrl.trim()) {
      setError('请填写作品标题并上传图片或视频');
      return;
    }

    const res = await fetch('/api/admin/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        description,
        category,
        media_type: mediaType,
        media_url: mediaUrl,
        poster_url: posterUrl,
        external_url: externalUrl,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || '发布失败');
      return;
    }
    setTitle('');
    setDescription('');
    setMediaUrl('');
    setPosterUrl('');
    setExternalUrl('');
    load();
  };

  const handleDelete = async (id: number, itemTitle: string) => {
    if (!window.confirm(`确定删除作品「${itemTitle}」吗？`)) return;
    await fetch(`/api/admin/gallery?id=${id}`, { method: 'DELETE' });
    load();
  };

  return (
    <div>
      <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: 6 }}>光影与视频管理</h1>
      <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 20 }}>
        上传摄影照片或手机拍摄的短视频（支持 MP4 / WebM / MOV，最大 200MB），在前台「光影与作品」馆展示
      </p>

      <form className="admin-card" onSubmit={handleAdd} style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="form-grid">
          <input
            type="text"
            className="input"
            placeholder="作品标题 *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="text"
            className="input"
            placeholder="分组标签（例如：旅途摄影、日常视频）"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => mediaInputRef.current?.click()}
            disabled={uploading}
          >
            <Upload size={15} />
            <span>{uploading ? '上传中...' : '上传照片或视频'}</span>
          </button>
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) uploadFile(f, 'media');
            }}
          />
          <input
            type="text"
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="上传后自动填入文件地址"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            required
          />
          <select
            className="select"
            style={{ width: 120 }}
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
          >
            <option value="image">图片作品</option>
            <option value="video">视频作品</option>
          </select>
        </div>

        {mediaType === 'video' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => posterInputRef.current?.click()}
              disabled={uploading}
            >
              <ImageIcon size={15} />
              <span>上传视频封面图（选填）</span>
            </button>
            <input
              ref={posterInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) uploadFile(f, 'poster');
              }}
            />
            <input
              type="text"
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              placeholder="视频封面图地址（留空将自动显示视频首帧）"
              value={posterUrl}
              onChange={(e) => setPosterUrl(e.target.value)}
            />
          </div>
        )}

        <textarea
          className="textarea"
          style={{ minHeight: 72 }}
          placeholder="写一句关于这张照片或这段视频背后故事的介绍（选填）..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <input
          type="url"
          className="input"
          placeholder="相关外部链接（选填，例如作品网址）"
          value={externalUrl}
          onChange={(e) => setExternalUrl(e.target.value)}
        />

        {error && <p style={{ color: 'var(--danger)', fontSize: '0.86rem' }}>{error}</p>}

        <div>
          <button type="submit" className="btn btn-primary" disabled={uploading}>
            <Plus size={16} />
            <span>发布到光影与作品馆</span>
          </button>
        </div>
      </form>

      <div className="gallery-grid">
        {items.map((item) => (
          <div key={item.id} className="admin-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="gallery-media-box">
              {item.media_type === 'video' ? (
                <>
                  {item.poster_url ? (
                    <img src={item.poster_url} alt={item.title} />
                  ) : (
                    <video src={item.media_url} muted playsInline preload="metadata" />
                  )}
                  <span className="video-play-pill">
                    <Play size={12} fill="currentColor" /> 视频
                  </span>
                </>
              ) : (
                <img src={item.media_url} alt={item.title} />
              )}
            </div>
            <div style={{ padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge">
                  {item.media_type === 'video' ? <Film size={11} /> : <ImageIcon size={11} />}
                  {item.category}
                </span>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(item.id, item.title)}>
                  <Trash2 size={13} />
                </button>
              </div>
              <strong style={{ fontFamily: 'var(--font-serif)' }}>{item.title}</strong>
              {item.description && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>{item.description}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
