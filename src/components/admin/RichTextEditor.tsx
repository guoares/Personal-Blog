'use client';

import React, { useRef, useState } from 'react';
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
  Film,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Underline as UnderlineIcon,
  Upload,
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

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = '在这里开始写作吧…… 支持直接拖拽或 Ctrl+V 粘贴照片，也可以点击上方按钮上传插入视频。',
}: RichTextEditorProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<'image' | 'video' | null>(null);
  const [uploadError, setUploadError] = useState('');

  const uploadMedia = async (file: File): Promise<{ url: string; media_type: 'image' | 'video' } | null> => {
    setUploadError('');
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
    setUploading(isVideo ? 'video' : 'image');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || '上传失败，请检查文件格式和大小');
        return null;
      }
      return { url: data.url, media_type: data.media_type };
    } catch {
      setUploadError('上传失败，请检查网络连接');
      return null;
    } finally {
      setUploading(null);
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
        if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
          event.preventDefault();
          uploadMedia(file).then((uploaded) => {
            if (!uploaded || !editor) return;
            if (uploaded.media_type === 'video') {
              editor
                .chain()
                .focus()
                .insertContent({ type: 'video', attrs: { src: uploaded.url } })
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
        .insertContent({ type: 'video', attrs: { src: uploaded.url } })
        .run();
    }
  };

  const insertLink = () => {
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('请输入要跳转的网址（例如 https://www.bh9fdz.cn）：', prev);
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
          <span>{uploading === 'video' ? '视频上传中...' : '插入视频'}</span>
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
          accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
          onChange={handleVideoPick}
          style={{ display: 'none' }}
        />
      </div>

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
