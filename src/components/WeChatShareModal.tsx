'use client';

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, ExternalLink, QrCode, Share2, Smartphone, X } from 'lucide-react';
import {
  buildMomentsCaption,
  copyTextSafely,
  detectShareEnv,
  generateSharePoster,
  type ShareEnvInfo,
  type SharePosterResult,
} from '@/lib/sharePoster';

interface WeChatShareModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  excerpt: string;
  coverImage?: string;
  articleUrl: string;
  siteName: string;
  dateLabel: string;
  initialMode?: 'poster' | 'wechat-guide';
  pregeneratedPoster?: SharePosterResult | null;
}

export function WeChatShareModal({
  open,
  onClose,
  title,
  excerpt,
  coverImage,
  articleUrl,
  siteName,
  dateLabel,
  initialMode = 'poster',
  pregeneratedPoster = null,
}: WeChatShareModalProps) {
  const [mode, setMode] = useState<'poster' | 'wechat-guide'>(initialMode);
  const [poster, setPoster] = useState<SharePosterResult | null>(pregeneratedPoster);
  const [generating, setGenerating] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareHint, setShareHint] = useState('');
  const [env, setEnv] = useState<ShareEnvInfo>({
    isWeChat: false,
    isIOS: false,
    isAndroid: false,
    isMobile: false,
    canShareLink: false,
    canShareFiles: false,
  });

  const momentsCaption = buildMomentsCaption(title, excerpt, articleUrl);

  useEffect(() => {
    setEnv(detectShareEnv());
  }, []);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setShareHint('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open || mode !== 'poster') return;

    if (pregeneratedPoster) {
      setPoster(pregeneratedPoster);
      setGenerating(false);
      return;
    }

    let cancelled = false;
    setGenerating(true);
    generateSharePoster({
      title,
      excerpt,
      coverImage,
      articleUrl,
      siteName,
      dateLabel,
    })
      .then((res) => {
        if (!cancelled) setPoster(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, mode, pregeneratedPoster, title, excerpt, coverImage, articleUrl, siteName, dateLabel]);

  if (!open) return null;

  const handleCopy = async (text: string, type: 'caption' | 'link') => {
    await copyTextSafely(text);
    if (type === 'caption') {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2200);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const downloadPoster = () => {
    if (!poster?.dataUrl) return;
    const a = document.createElement('a');
    a.href = poster.dataUrl;
    a.download = `${title.slice(0, 20)}-朋友圈海报.png`;
    a.click();
  };

  const handleNativeFileShare = () => {
    if (!poster?.file || typeof navigator.share !== 'function') return;
    void copyTextSafely(momentsCaption).then((ok) => {
      if (ok) setShareHint('推荐文案已复制到剪贴板，进入朋友圈直接粘贴即可！');
    });
    navigator
      .share({
        files: [poster.file],
        title,
        text: momentsCaption,
      })
      .catch((err: unknown) => {
        if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
          return;
        }
        setShareHint('当前浏览器暂不支持带图系统分享，请长按上方海报保存后发朋友圈。');
      });
  };

  const handleNativeLinkShare = () => {
    if (typeof navigator.share !== 'function') return;
    navigator
      .share({
        title,
        text: excerpt || title,
        url: articleUrl,
      })
      .catch((err: unknown) => {
        if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'AbortError') {
          return;
        }
        setShareHint('调起系统分享失败，请使用下方的复制或海报保存功能。');
      });
  };

  const handleCopyAndOpenWeChat = async () => {
    await copyTextSafely(momentsCaption);
    setCopiedText(true);
    setShareHint('文案与链接已复制，正在尝试打开微信...');
    window.location.href = 'weixin://';
  };

  // Mode 1: WeChat Built-in Browser Top-Right Guide Overlay
  if (mode === 'wechat-guide') {
    return (
      <div className="wechat-guide-overlay" onClick={onClose}>
        <div className="wechat-guide-arrow" aria-hidden="true">
          <svg width="88" height="88" viewBox="0 0 88 88" fill="none">
            <path
              d="M16 74 C 42 66, 62 42, 68 14"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="6 6"
            />
            <path
              d="M57 22 L 69 12 L 77 25"
              stroke="#ffffff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="wechat-guide-card" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.14rem', color: 'var(--text)' }}>
              点击右上角 ··· 分享到朋友圈
            </strong>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭引导">
              <X size={16} />
            </button>
          </div>

          <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.75, marginBottom: 18 }}>
            <p>1. 轻点微信右上角的 <strong>「···」</strong> 菜单按钮</p>
            <p>2. 选择 <strong>「分享到朋友圈」</strong> 即可直接发布文章卡片</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              知道了
            </button>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => setMode('poster')}
            >
              <QrCode size={15} />
              <span>改用二维码海报分享</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Mode 2: Poster & Native Share Modal
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Share2 size={18} style={{ color: 'var(--accent)' }} />
            <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem' }}>分享到微信朋友圈</strong>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭分享窗口">
            <X size={17} />
          </button>
        </div>

        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 12 }}>
          {env.isMobile
            ? '📱 可直接调起手机分享选择「微信朋友圈」，或长按保存下方海报图发朋友圈。'
            : '🖥️ 用手机微信扫描海报二维码即可打开本文，发朋友圈更精致。'}
        </p>

        <div
          style={{
            background: 'var(--bg-soft)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 10,
            marginBottom: 14,
            textAlign: 'center',
          }}
        >
          {generating || !poster?.dataUrl ? (
            <div style={{ padding: '60px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              正在生成高清朋友圈海报...
            </div>
          ) : (
            <img
              src={poster.dataUrl}
              alt="微信朋友圈分享海报"
              style={{
                width: '100%',
                maxHeight: '46vh',
                objectFit: 'contain',
                borderRadius: 8,
                margin: '0 auto',
              }}
            />
          )}
        </div>

        {shareHint && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'var(--accent-soft)',
              color: 'var(--accent)',
              fontSize: '0.84rem',
              marginBottom: 12,
            }}
          >
            {shareHint}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {env.canShareFiles && poster?.file && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handleNativeFileShare}
            >
              <Smartphone size={16} />
              <span>一键调起微信发海报到朋友圈</span>
            </button>
          )}

          {env.canShareLink && (
            <button
              type="button"
              className={env.canShareFiles ? 'btn btn-soft' : 'btn btn-primary'}
              style={{ width: '100%' }}
              onClick={handleNativeLinkShare}
            >
              <Share2 size={16} />
              <span>调起系统分享发送文章链接</span>
            </button>
          )}

          {env.isMobile && !env.canShareLink && !env.isWeChat && (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handleCopyAndOpenWeChat}
            >
              <ExternalLink size={16} />
              <span>复制文案并打开微信</span>
            </button>
          )}

          <button
            type="button"
            className={env.canShareLink || env.isMobile ? 'btn btn-soft' : 'btn btn-primary'}
            style={{ width: '100%' }}
            onClick={() => handleCopy(momentsCaption, 'caption')}
          >
            {copiedText ? <Check size={16} /> : <Copy size={16} />}
            <span>{copiedText ? '已复制！直接去朋友圈粘贴即可' : '一键复制朋友圈文案 + 链接'}</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button type="button" className="btn btn-soft" onClick={downloadPoster} disabled={!poster?.dataUrl}>
              <Download size={16} />
              <span>保存海报图</span>
            </button>
            <button type="button" className="btn btn-soft" onClick={() => handleCopy(articleUrl, 'link')}>
              {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              <span>{copiedLink ? '链接已复制' : '仅复制链接'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
