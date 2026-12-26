'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  Globe,
  History,
  Image as ImageIcon,
  Lock,
  Save,
  Send,
  Share2,
} from 'lucide-react';
import type { Post, PostVisibility } from '@/lib/types';
import { formatDateCN } from '@/lib/html';
import { detectShareEnv } from '@/lib/sharePoster';
import { RichTextEditor } from './RichTextEditor';
import { WeChatShareModal } from '@/components/WeChatShareModal';

interface PostEditorFormProps {
  initialPost?: Post | null;
}

interface LocalDraftSnapshot {
  title: string;
  excerpt: string;
  coverImage: string;
  contentHtml: string;
  tagsText: string;
  isPinned: boolean;
  visibility: PostVisibility;
  passwordHint: string;
  scheduledAt: string;
  savedAt: string;
}

function isoToDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatTimeHM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatMonthDayTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostEditorForm({ initialPost }: PostEditorFormProps) {
  const router = useRouter();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const autoSaveKey = `blog_editor_autosave_${initialPost?.id ?? 'new'}`;
  const isFirstRender = useRef(true);

  const [siteName, setSiteName] = useState('暖灯札记');
  const [siteUrl, setSiteUrl] = useState('https://blog.bh9fdz.cn');

  const [postId, setPostId] = useState<number | null>(initialPost?.id || null);
  const [title, setTitle] = useState(initialPost?.title || '');
  const [slug, setSlug] = useState(initialPost?.slug || '');
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || '');
  const [coverImage, setCoverImage] = useState(initialPost?.cover_image || '');
  const [contentHtml, setContentHtml] = useState(initialPost?.content_html || '');
  const [tagsText, setTagsText] = useState((initialPost?.tags || []).join('，'));
  const [isPinned, setIsPinned] = useState(Boolean(initialPost?.is_pinned));
  const [status, setStatus] = useState<'draft' | 'published'>(initialPost?.status || 'draft');
  const [visibility, setVisibility] = useState<PostVisibility>(initialPost?.visibility || 'public');
  const [accessPassword, setAccessPassword] = useState(initialPost?.access_password || '');
  const [passwordHint, setPasswordHint] = useState(initialPost?.password_hint || '');

  const [savedPublishedAt, setSavedPublishedAt] = useState(initialPost?.published_at || '');
  // Only pre-fill scheduledAt when the post has a future publish time
  const initialIsFuture =
    Boolean(initialPost?.published_at && new Date(initialPost.published_at).getTime() > Date.now());
  const [scheduledAt, setScheduledAt] = useState(
    initialIsFuture ? isoToDatetimeLocal(initialPost?.published_at) : ''
  );

  const [uploadingCover, setUploadingCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [shareOpen, setShareOpen] = useState(false);
  const [shareMode, setShareMode] = useState<'poster' | 'wechat-guide'>('poster');

  const [autoSavedAt, setAutoSavedAt] = useState('');
  const [pendingRecovery, setPendingRecovery] = useState<LocalDraftSnapshot | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.site_name) setSiteName(d.settings.site_name);
        if (d.settings?.site_url) setSiteUrl(d.settings.site_url);
      })
      .catch(() => {});
  }, []);

  // Check for unsaved local auto-save draft on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(autoSaveKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as LocalDraftSnapshot;
      if (!parsed || !parsed.savedAt) return;
      const hasContent = Boolean(parsed.title?.trim() || parsed.contentHtml?.replace(/<[^>]+>/g, '').trim());
      if (!hasContent) return;

      const isDifferent =
        parsed.title !== (initialPost?.title || '') ||
        parsed.contentHtml !== (initialPost?.content_html || '') ||
        parsed.excerpt !== (initialPost?.excerpt || '');

      const isNewerThanServer = initialPost?.updated_at
        ? new Date(parsed.savedAt).getTime() > new Date(initialPost.updated_at).getTime()
        : true;

      if (isDifferent && isNewerThanServer) {
        setPendingRecovery(parsed);
      }
    } catch {
      // ignore corrupted storage
    }
  }, [autoSaveKey, initialPost?.content_html, initialPost?.excerpt, initialPost?.title, initialPost?.updated_at]);

  // Debounced auto-save to localStorage (1.5s)
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (pendingRecovery) return;

    const timer = setTimeout(() => {
      const hasAnything = Boolean(title.trim() || contentHtml.replace(/<[^>]+>/g, '').trim());
      if (!hasAnything) return;
      try {
        const nowIso = new Date().toISOString();
        const snapshot: LocalDraftSnapshot = {
          title,
          excerpt,
          coverImage,
          contentHtml,
          tagsText,
          isPinned,
          visibility,
          passwordHint,
          scheduledAt,
          savedAt: nowIso,
        };
        localStorage.setItem(autoSaveKey, JSON.stringify(snapshot));
        setAutoSavedAt(formatTimeHM(nowIso));
      } catch {
        // storage full or private mode
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    autoSaveKey,
    contentHtml,
    coverImage,
    excerpt,
    isPinned,
    passwordHint,
    pendingRecovery,
    scheduledAt,
    tagsText,
    title,
    visibility,
  ]);

  const handleRestoreDraft = () => {
    if (!pendingRecovery) return;
    setTitle(pendingRecovery.title || '');
    setExcerpt(pendingRecovery.excerpt || '');
    setCoverImage(pendingRecovery.coverImage || '');
    setContentHtml(pendingRecovery.contentHtml || '');
    setTagsText(pendingRecovery.tagsText || '');
    setIsPinned(Boolean(pendingRecovery.isPinned));
    setVisibility(pendingRecovery.visibility || 'public');
    setPasswordHint(pendingRecovery.passwordHint || '');
    setScheduledAt(pendingRecovery.scheduledAt || '');
    setPendingRecovery(null);
    setMessage('已恢复上次自动暂存的草稿内容！');
  };

  const handleDiscardRecovery = () => {
    try {
      localStorage.removeItem(autoSaveKey);
    } catch {
      // ignore
    }
    setPendingRecovery(null);
  };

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

  const isScheduledFuture = Boolean(scheduledAt && new Date(scheduledAt).getTime() > Date.now());

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    setError('');
    setMessage('');
    if (!title.trim()) {
      setError('请先填写文章标题');
      return;
    }
    if (visibility === 'password' && !accessPassword.trim()) {
      setError('已选择「密码访问」，请先填写访问密码');
      return;
    }

    setSaving(true);
    try {
      const savedWasFuture = Boolean(savedPublishedAt && new Date(savedPublishedAt).getTime() > Date.now());
      let publishedAtIso: string | undefined;
      if (scheduledAt) {
        const parsed = new Date(scheduledAt);
        if (!Number.isNaN(parsed.getTime())) {
          publishedAtIso = parsed.toISOString();
        }
      } else if (targetStatus === 'published' && savedWasFuture) {
        // User cleared a previous future schedule and wants immediate publish
        publishedAtIso = new Date().toISOString();
      }

      const payload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim(),
        cover_image: coverImage.trim(),
        content_html: contentHtml,
        tags: tagsText,
        is_pinned: isPinned,
        status: targetStatus,
        visibility,
        access_password: visibility === 'password' ? accessPassword.trim() : '',
        password_hint: visibility === 'password' ? passwordHint.trim() : '',
        ...(publishedAtIso ? { published_at: publishedAtIso } : {}),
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
      setSavedPublishedAt(saved.published_at || '');

      try {
        localStorage.removeItem(autoSaveKey);
        localStorage.removeItem(`blog_editor_autosave_${saved.id}`);
      } catch {
        // ignore
      }
      setAutoSavedAt('');
      setPendingRecovery(null);

      if (targetStatus === 'draft') {
        setMessage('草稿已安全保存到服务器，随时可以回来继续写。');
      } else if (publishedAtIso && new Date(publishedAtIso).getTime() > Date.now()) {
        setMessage(`已设定定时发布，文章将于 ${formatMonthDayTime(publishedAtIso)} 自动公开上线！`);
      } else if (visibility === 'private') {
        setMessage('私密文章已保存，仅你登录后台后可见，不会出现在首页。');
      } else if (visibility === 'password') {
        setMessage('密码保护文章已发布！读者需要输入你设置的密码才能阅读正文。');
      } else {
        setMessage('文章已成功发布上线！你可以直接点击右侧按钮发朋友圈。');
      }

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

  const handleQuickShare = () => {
    const env = detectShareEnv();
    if (env.isWeChat) {
      setShareMode('wechat-guide');
      setShareOpen(true);
      return;
    }
    if (env.isIOS && env.canShareLink && slug) {
      navigator
        .share({
          title: title || '新文章',
          text: excerpt || title,
          url: articleUrl,
        })
        .catch((err: unknown) => {
          if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
            return;
          }
          setShareMode('poster');
          setShareOpen(true);
        });
      return;
    }
    setShareMode('poster');
    setShareOpen(true);
  };

  const canPublicShare = status === 'published' && slug && visibility !== 'private' && !isScheduledFuture;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>
              {postId ? '编辑文章' : '写新文章'}
            </h1>
            {autoSavedAt && (
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  background: 'var(--bg-soft)',
                  padding: '2px 10px',
                  borderRadius: 999,
                  border: '1px solid var(--border)',
                }}
              >
                防丢保护：已自动暂存 {autoSavedAt}
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            文字、照片、视频与音频均在这里统一发布，写作内容会自动本地暂存防丢失
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {canPublicShare && (
            <button type="button" className="btn btn-soft" onClick={handleQuickShare}>
              <Share2 size={15} />
              <span>发朋友圈</span>
            </button>
          )}
          {slug && (
            <Link href={`/posts/${encodeURIComponent(slug)}`} target="_blank" className="btn btn-soft">
              <ExternalLink size={15} />
              <span>{canPublicShare ? '查看文章' : '预览文章'}</span>
            </Link>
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
            {isScheduledFuture ? <Clock size={15} /> : <Send size={15} />}
            <span>
              {saving
                ? '保存中...'
                : isScheduledFuture
                  ? '设定定时发布'
                  : status === 'published'
                    ? '更新已发布文章'
                    : '立即发布'}
            </span>
          </button>
        </div>
      </div>

      {pendingRecovery && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: 'var(--accent-soft)',
            border: '1px solid var(--accent)',
            color: 'var(--text)',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <History size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span>
              检测到上次未保存的草稿（{formatMonthDayTime(pendingRecovery.savedAt)}），是否恢复？
            </span>
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleRestoreDraft}>
              恢复草稿
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={handleDiscardRecovery}>
              忽略
            </button>
          </div>
        </div>
      )}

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
          {canPublicShare && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleQuickShare}>
              <Share2 size={14} />
              <span>立即分享到朋友圈</span>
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

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            文章标签（用逗号分隔，选填，例如：随笔，旅行，视频）
          </label>
          <input
            type="text"
            className="input"
            placeholder="例如：生活记录，随笔，旅行"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
        </div>

        {/* Visibility & Scheduled Publishing Panel */}
        <div
          style={{
            padding: 16,
            borderRadius: 12,
            background: 'var(--bg-soft)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 8 }}>
              谁可以看这篇文章
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[
                { key: 'public' as PostVisibility, label: '公开可见', icon: Globe },
                { key: 'password' as PostVisibility, label: '密码访问', icon: Lock },
                { key: 'private' as PostVisibility, label: '仅自己可见（私密）', icon: EyeOff },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = visibility === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className={`pill ${active ? 'active' : ''}`}
                    onClick={() => setVisibility(opt.key)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <Icon size={14} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {visibility === 'password' && (
            <div className="form-grid" style={{ marginBottom: 0 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                  访问密码 *
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如：2026 或自定义暗号"
                  value={accessPassword}
                  onChange={(e) => setAccessPassword(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                  密码提示（选填，显示在解锁框上方）
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="例如：我们的旅行城市 / 联系我获取"
                  value={passwordHint}
                  onChange={(e) => setPasswordHint(e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              定时发布时间（选填，留空则发布时立即公开；设置未来时间后到点自动显示）
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="datetime-local"
                className="input"
                style={{ maxWidth: 260 }}
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
              />
              {scheduledAt && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setScheduledAt('')}>
                  清除定时（改为立即发布）
                </button>
              )}
            </div>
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
            正文内容（点击「插入图片」「插入视频」「插入音频」可直接在正文中插入多媒体）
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
          initialMode={shareMode}
        />
      )}
    </div>
  );
}

