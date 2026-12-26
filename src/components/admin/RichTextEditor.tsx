'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import ImageExtension from '@tiptap/extension-image';
import LinkExtension from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Placeholder from '@tiptap/extension-placeholder';
import {
  AlignCenter,
  AlignLeft,
  Bold,
  CheckCircle2,
  Film,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Music,
  Quote,
  Underline as UnderlineIcon,
  Upload,
  X,
} from 'lucide-react';

// Custom TipTap Video Node for native HTML5 video playback inside articles
const VideoNode = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      poster: { default: null },
      controls: { default: true },
      playsinline: { default: true },
      preload: { default: 'metadata' },
    };
  },
  parseHTML() {
    return [{ tag: 'video[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'video',
      mergeAttributes(HTMLAttributes, {
        controls: 'controls',
        playsinline: 'true',
        preload: 'metadata',
      }),
    ];
  },
});

// Custom TipTap Audio Node for native HTML5 audio / background music playback inside articles
const AudioNode = Node.create({
  name: 'audio',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      controls: { default: true },
      preload: { default: 'metadata' },
    };
  },
  parseHTML() {
    return [{ tag: 'audio[src]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'audio',
      mergeAttributes(HTMLAttributes, {
        controls: 'controls',
        preload: 'metadata',
      }),
    ];
  },
});

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

interface UploadResult {
  url: string;
  posterUrl?: string;
  media_type: 'image' | 'video' | 'audio';
}

function formatMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = '在这里开始写作吧…… 支持直接拖拽或 Ctrl+V 粘贴照片，也可以点击上方按钮插入视频或音频。',
}: RichTextEditorProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<'image' | 'video' | 'audio' | null>(null);
  const [compressProgress, setCompressProgress] = useState<number | null>(null);
  const [statusLabel, setStatusLabel] = useState('');
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadError, setUploadError] = useState('');

  const pollVideoJob = async (jobId: string): Promise<UploadResult | null> => {
    for (let i = 0; i < 600; i += 1) {
      await new Promise((r) => setTimeout(r, 1200));
      const res = await fetch(`/api/admin/upload/status?job_id=${encodeURIComponent(jobId)}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        setUploadError('查询视频压缩进度失败');
        return null;
      }
      const data = await res.json();
      const job = data.job;
      if (!job) {
        setUploadError('视频压缩任务状态丢失');
        return null;
      }
      if (job.status === 'queued') {
        setCompressProgress(Math.max(1, job.progress || 1));
        setStatusLabel('排队等待高清压缩中...');
      } else if (job.status === 'processing') {
        setCompressProgress(job.progress || 5);
        setStatusLabel(`正在高清压缩视频（${job.progress || 5}%），压缩完成后自动插入文章...`);
      } else if (job.status === 'done' && job.url) {
        setCompressProgress(100);
        if (job.originalSize && job.compressedSize && job.compressedSize < job.originalSize) {
          const savedPct = Math.round(((job.originalSize - job.compressedSize) / job.originalSize) * 100);
          setUploadNotice(
            `视频压缩完成：${formatMB(job.originalSize)} → ${formatMB(job.compressedSize)}（节省 ${savedPct}%），已自动插入文章！`
          );
        } else {
          setUploadNotice('视频已优化处理并自动插入文章！');
        }
        return {
          url: job.url,
          posterUrl: job.posterUrl || undefined,
          media_type: 'video',
        };
      } else if (job.status === 'error') {
        setUploadError(job.error || '视频处理失败');
        return null;
      }
    }
    setUploadError('视频压缩超时，请尝试上传更短的视频');
    return null;
  };

  const uploadMedia = async (file: File): Promise<UploadResult | null> => {
    setUploadError('');
    setUploadNotice('');
    setCompressProgress(null);
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    const isAudio = file.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name);
    const kind: 'image' | 'video' | 'audio' = isVideo ? 'video' : isAudio ? 'audio' : 'image';
    setUploading(kind);
    setStatusLabel(
      kind === 'video'
        ? '正在上传视频文件，请保持页面不要关闭...'
        : kind === 'audio'
          ? '正在上传音频文件...'
          : '正在上传图片...'
    );

    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || '上传失败，请检查文件格式和大小');
        return null;
      }

      if (data.processing && data.job_id) {
        setCompressProgress(2);
        setStatusLabel('上传完成，开始高清压缩视频...');
        return await pollVideoJob(data.job_id);
      }

      if (data.media_type === 'audio') {
        setUploadNotice('音频上传完成，已自动插入文章！');
      }

      return { url: data.url, media_type: data.media_type };
    } catch {
      setUploadError('上传失败，请检查网络连接');
      return null;
    } finally {
      setUploading(null);
      setCompressProgress(null);
      setStatusLabel('');
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Highlight,
      ImageExtension.configure({ inline: false }),
      LinkExtension.configure({ openOnClick: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({ placeholder }),
      VideoNode,
      AudioNode,
    ],
    content: value,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              uploadMedia(file).then((uploaded) => {
                if (uploaded && editor) {
                  editor.chain().focus().setImage({ src: uploaded.url }).run();
                }
              });
              return true;
            }
          }
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const file = files[0];
        if (
          file.type.startsWith('image/') ||
          file.type.startsWith('video/') ||
          file.type.startsWith('audio/') ||
          /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(file.name)
        ) {
          event.preventDefault();
          uploadMedia(file).then((uploaded) => {
            if (!uploaded || !editor) return;
            if (uploaded.media_type === 'video') {
              editor
                .chain()
                .focus()
                .insertContent({
                  type: 'video',
                  attrs: { src: uploaded.url, poster: uploaded.posterUrl || null },
                })
                .run();
            } else if (uploaded.media_type === 'audio') {
              editor
                .chain()
                .focus()
                .insertContent({
                  type: 'audio',
                  attrs: { src: uploaded.url },
                })
                .run();
            } else {
              editor.chain().focus().setImage({ src: uploaded.url }).run();
            }
          });
          return true;
        }
        return false;
      },
    },
  });

  // Sync external updates (e.g., recovering an auto-saved local draft)
  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', false);
    }
  }, [editor, value]);

  if (!editor) return null;

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const uploaded = await uploadMedia(file);
    if (uploaded) {
      editor.chain().focus().setImage({ src: uploaded.url }).run();
    }
  };

  const handleVideoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const uploaded = await uploadMedia(file);
    if (uploaded) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'video',
          attrs: { src: uploaded.url, poster: uploaded.posterUrl || null },
        })
        .run();
    }
  };

  const handleAudioPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const uploaded = await uploadMedia(file);
    if (uploaded) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'audio',
          attrs: { src: uploaded.url },
        })
        .run();
    }
  };

  const insertLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('请输入要跳转的网址（例如 https://blog.bh9fdz.cn）：', prev);
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run();
      return;
    }
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    editor.chain().focus().setLink({ href: normalized }).run();
  };

  return (
    <div className="editor-shell">
      <div className="editor-toolbar">
        <button
          type="button"
          className={`tool-btn ${editor.isActive('heading', { level: 2 }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="大标题"
        >
          <Heading2 size={15} />
          <span>大标题</span>
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('heading', { level: 3 }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="小标题"
        >
          <Heading3 size={15} />
          <span>小标题</span>
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('bold') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="加粗"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('italic') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="斜体"
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('underline') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="下划线"
        >
          <UnderlineIcon size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('highlight') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleHighlight().run()}
          title="荧光笔高亮"
        >
          <Highlighter size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('blockquote') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="引用段落"
        >
          <Quote size={15} />
          <span>引用</span>
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('bulletList') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="项目列表"
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('orderedList') ? 'active' : ''}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="编号列表"
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive({ textAlign: 'left' }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          title="左对齐"
        >
          <AlignLeft size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive({ textAlign: 'center' }) ? 'active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          title="居中对齐"
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          className={`tool-btn ${editor.isActive('link') ? 'active' : ''}`}
          onClick={insertLink}
          title="插入链接"
        >
          <Link2 size={15} />
          <span>链接</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          style={{ color: 'var(--accent)', fontWeight: 600 }}
          onClick={() => imageInputRef.current?.click()}
          disabled={uploading !== null}
        >
          <ImageIcon size={15} />
          <span>{uploading === 'image' ? '传图中...' : '插入图片'}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          style={{ color: 'var(--success)', fontWeight: 600 }}
          onClick={() => videoInputRef.current?.click()}
          disabled={uploading !== null}
        >
          {uploading === 'video' ? <Upload size={15} /> : <Film size={15} />}
          <span>{uploading === 'video' ? '视频处理中...' : '插入视频'}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          style={{ color: 'var(--text)', fontWeight: 600 }}
          onClick={() => audioInputRef.current?.click()}
          disabled={uploading !== null}
          title="上传 MP3 / M4A / WAV 等音频插入文章"
        >
          <Music size={15} />
          <span>{uploading === 'audio' ? '传音频中...' : '插入音频'}</span>
        </button>

        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          onChange={handleImagePick}
          style={{ display: 'none' }}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
          onChange={handleVideoPick}
          style={{ display: 'none' }}
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac"
          onChange={handleAudioPick}
          style={{ display: 'none' }}
        />
      </div>

      {uploading === 'video' && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-soft)',
            borderBottom: '1px solid var(--border)',
            fontSize: '0.86rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, color: 'var(--text)' }}>
            <span>{statusLabel}</span>
            {compressProgress !== null && <strong style={{ color: 'var(--accent)' }}>{compressProgress}%</strong>}
          </div>
          <div style={{ height: 6, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${compressProgress ?? 15}%`,
                background: 'var(--accent)',
                transition: 'width 0.3s ease',
              }}
            />
          </div>
        </div>
      )}

      {uploadNotice && (
        <div
          style={{
            padding: '8px 14px',
            background: 'rgba(47,125,87,0.12)',
            color: 'var(--success)',
            fontSize: '0.86rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} />
            {uploadNotice}
          </span>
          <button
            type="button"
            onClick={() => setUploadNotice('')}
            style={{ background: 'transparent', border: 0, cursor: 'pointer', color: 'inherit' }}
            aria-label="关闭提示"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {uploadError && (
        <div style={{ padding: '8px 14px', background: 'rgba(192,57,43,0.1)', color: 'var(--danger)', fontSize: '0.86rem' }}>
          {uploadError}
        </div>
      )}

      <div className="editor-content prose">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

