'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, KeyRound, Save, Upload } from 'lucide-react';
import type { SiteSettings } from '@/lib/types';
import { RichTextEditor } from '@/components/admin/RichTextEditor';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/admin/settings', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        setNewUsername(d.settings?.admin_username || 'admin');
      });
  }, []);

  if (!settings) return <p style={{ color: 'var(--text-muted)' }}>正在加载设置...</p>;

  const updateField = <K extends keyof SiteSettings>(key: K, val: SiteSettings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: val } : prev));
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        updateField('blogger_avatar', data.url);
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSavedMsg('全站设置已保存并立即生效！');
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    const res = await fetch('/api/admin/password', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        current_password: currentPassword,
        new_username: newUsername,
        new_password: newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPwdErr(data.error || '修改失败');
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setPwdMsg('管理员账号密码已更新！');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>网站设置与数据备份</h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            全站名称、头像、自我介绍、备案号与评论规则均可在这里零代码修改
          </p>
        </div>
        <a href="/api/admin/backup" className="btn btn-primary">
          <Download size={16} />
          <span>一键下载全站数据与图片备份 (.zip)</span>
        </a>
      </div>

      <form className="admin-card" onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem' }}>基本信息与外观文字</strong>

        <div className="form-grid">
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              博客名称
            </label>
            <input
              type="text"
              className="input"
              value={settings.site_name}
              onChange={(e) => updateField('site_name', e.target.value)}
              required
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              博主昵称
            </label>
            <input
              type="text"
              className="input"
              value={settings.blogger_name}
              onChange={(e) => updateField('blogger_name', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-grid">
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              副标题 / 网站简介
            </label>
            <input
              type="text"
              className="input"
              value={settings.site_subtitle}
              onChange={(e) => updateField('site_subtitle', e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              博客网址（用于生成朋友圈二维码与 RSS）
            </label>
            <input
              type="url"
              className="input"
              value={settings.site_url}
              onChange={(e) => updateField('site_url', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            博主头像
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <img
              src={settings.blogger_avatar || '/images/seed/avatar.jpg'}
              alt="头像预览"
              style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border)' }}
            />
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
            >
              <Upload size={14} />
              <span>{uploadingAvatar ? '上传中...' : '更换头像图片'}</span>
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleAvatarUpload}
            />
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            首页欢迎语
          </label>
          <input
            type="text"
            className="input"
            value={settings.welcome_quote}
            onChange={(e) => updateField('welcome_quote', e.target.value)}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            个人简介（显示在「关于我」名片处）
          </label>
          <textarea
            className="textarea"
            style={{ minHeight: 72 }}
            value={settings.blogger_bio}
            onChange={(e) => updateField('blogger_bio', e.target.value)}
          />
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 8 }}>
            「关于我」页面详细图文介绍
          </label>
          <RichTextEditor
            value={settings.about_html}
            onChange={(html) => updateField('about_html', html)}
            placeholder="介绍一下你自己、兴趣爱好或这个博客的初衷..."
          />
        </div>

        <div className="form-grid">
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              微信号（选填，留空不显示）
            </label>
            <input
              type="text"
              className="input"
              value={settings.wechat_id}
              onChange={(e) => updateField('wechat_id', e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              联系邮箱（选填）
            </label>
            <input
              type="email"
              className="input"
              value={settings.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid">
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              页脚版权文字
            </label>
            <input
              type="text"
              className="input"
              value={settings.footer_text}
              onChange={(e) => updateField('footer_text', e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              ICP 备案号（选填，留空不显示）
            </label>
            <input
              type="text"
              className="input"
              placeholder="例如：陕ICP备xxxxxxxx号"
              value={settings.icp_number}
              onChange={(e) => updateField('icp_number', e.target.value)}
            />
          </div>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.92rem' }}>
          <input
            type="checkbox"
            checked={Boolean(settings.comment_require_approval)}
            onChange={(e) => updateField('comment_require_approval', e.target.checked ? 1 : 0)}
            style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
          />
          <span>开启「新评论先审核后显示」（关闭时读者留言会立即显示）</span>
        </label>

        {savedMsg && (
          <div style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.9rem' }}>
            <CheckCircle2 size={16} />
            <span>{savedMsg}</span>
          </div>
        )}

        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={16} />
            <span>{saving ? '保存中...' : '保存全站设置'}</span>
          </button>
        </div>
      </form>

      {/* Change Admin Password */}
      <form className="admin-card" onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={18} style={{ color: 'var(--accent)' }} />
          <span>修改后台登录账号与密码</span>
        </strong>
        <div className="form-grid">
          <input
            type="password"
            className="input"
            placeholder="当前密码 *"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <input
            type="text"
            className="input"
            placeholder="管理员账号"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            required
          />
        </div>
        <input
          type="password"
          className="input"
          placeholder="新密码（至少 6 位，留空则只改账号）"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        {pwdErr && <p style={{ color: 'var(--danger)', fontSize: '0.86rem' }}>{pwdErr}</p>}
        {pwdMsg && <p style={{ color: 'var(--success)', fontSize: '0.86rem' }}>{pwdMsg}</p>}
        <div>
          <button type="submit" className="btn btn-soft">
            更新账号与密码
          </button>
        </div>
      </form>
    </div>
  );
}
