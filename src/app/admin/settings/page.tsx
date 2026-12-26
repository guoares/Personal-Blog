'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCircle2, CloudUpload, Download, KeyRound, Save, Send, Upload } from 'lucide-react';
import type { SiteSettings } from '@/lib/types';
import { RichTextEditor } from '@/components/admin/RichTextEditor';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [testingNotify, setTestingNotify] = useState(false);
  const [notifyMsg, setNotifyMsg] = useState('');
  const [notifyErr, setNotifyErr] = useState('');

  const [runningCloudBackup, setRunningCloudBackup] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const [cloudErr, setCloudErr] = useState('');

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

  const persistSettings = async (): Promise<boolean> => {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      return true;
    }
    return false;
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
      const ok = await persistSettings();
      if (ok) {
        setSavedMsg('全站设置已保存并立即生效！');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotify = async () => {
    setNotifyMsg('');
    setNotifyErr('');
    setTestingNotify(true);
    try {
      const saved = await persistSettings();
      if (!saved) {
        setNotifyErr('保存设置失败，请重试');
        return;
      }
      const res = await fetch('/api/admin/notify/test', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setNotifyErr(data.error || '测试发送失败，请检查配置');
        return;
      }
      setNotifyMsg(data.message || '测试提醒已发送！请检查你的手机微信或邮箱。');
    } catch {
      setNotifyErr('网络异常，测试失败');
    } finally {
      setTestingNotify(false);
    }
  };

  const handleRunCloudBackup = async () => {
    setCloudMsg('');
    setCloudErr('');
    setRunningCloudBackup(true);
    try {
      const saved = await persistSettings();
      if (!saved) {
        setCloudErr('保存设置失败，请重试');
        return;
      }
      const res = await fetch('/api/admin/backup/cloud', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setCloudErr(data.error || '云端备份失败，请检查 WebDAV 地址和账号密码');
        return;
      }
      const sizeMb = data.size ? `${(data.size / (1024 * 1024)).toFixed(2)} MB` : '';
      setCloudMsg(data.message || `云端备份成功！已上传 ${data.filename || '备份压缩包'}${sizeMb ? `（${sizeMb}）` : ''}。`);
      // Refresh settings to display updated last_backup_at/status
      const refreshed = await fetch('/api/admin/settings', { cache: 'no-store' }).then((r) => r.json());
      if (refreshed.settings) setSettings(refreshed.settings);
    } catch {
      setCloudErr('网络异常，备份请求未能完成');
    } finally {
      setRunningCloudBackup(false);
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
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>网站设置、提醒与备份</h1>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            全站信息、新评论推送提醒与 WebDAV 自动云端备份均可在这里零代码配置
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

      {/* New Comment Instant Notification Card */}
      <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={18} style={{ color: 'var(--accent)' }} />
            <span>新评论即时提醒（手机微信 / 邮箱）</span>
          </strong>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
            有读者留言时自动推送到你的手机微信或邮箱，无需天天登录后台查看。两种方式任选其一或同时开启，留空则不提醒。
          </p>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            微信 / 手机推送地址（推荐，支持 Server酱、PushPlus、企业微信机器人、iPhone Bark）
          </label>
          <input
            type="url"
            className="input"
            placeholder="例如：https://sctapi.ftqq.com/你的SendKey.send 或 https://api.day.app/你的Key/"
            value={settings.notify_webhook_url || ''}
            onChange={(e) => updateField('notify_webhook_url', e.target.value)}
          />
        </div>

        <div
          style={{
            padding: 16,
            borderRadius: 12,
            background: 'var(--bg-soft)',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
            邮箱提醒（可选，填 QQ 邮箱 / 163 邮箱 SMTP 参数）
          </div>
          <div className="form-grid" style={{ marginBottom: 0 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                SMTP 服务器
              </label>
              <input
                type="text"
                className="input"
                placeholder="例如：smtp.qq.com"
                value={settings.notify_smtp_host || ''}
                onChange={(e) => updateField('notify_smtp_host', e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                端口（常用 465）
              </label>
              <input
                type="number"
                className="input"
                value={settings.notify_smtp_port || 465}
                onChange={(e) => updateField('notify_smtp_port', Number(e.target.value) || 465)}
              />
            </div>
          </div>
          <div className="form-grid" style={{ marginBottom: 0 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                发件邮箱账号
              </label>
              <input
                type="email"
                className="input"
                placeholder="例如：123456@qq.com"
                value={settings.notify_smtp_user || ''}
                onChange={(e) => updateField('notify_smtp_user', e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                邮箱授权码（不是登录密码）
              </label>
              <input
                type="password"
                className="input"
                placeholder="在邮箱设置中开启 SMTP 获取授权码"
                value={settings.notify_smtp_pass || ''}
                onChange={(e) => updateField('notify_smtp_pass', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>
              接收提醒的邮箱
            </label>
            <input
              type="email"
              className="input"
              placeholder="填你平时查收邮件的邮箱地址"
              value={settings.notify_email_to || ''}
              onChange={(e) => updateField('notify_email_to', e.target.value)}
            />
          </div>
        </div>

        {notifyErr && <div style={{ color: 'var(--danger)', fontSize: '0.88rem' }}>{notifyErr}</div>}
        {notifyMsg && (
          <div style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.88rem' }}>
            <CheckCircle2 size={16} />
            <span>{notifyMsg}</span>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-soft"
            disabled={saving || testingNotify}
            onClick={async () => {
              setNotifyMsg('');
              setNotifyErr('');
              setSaving(true);
              try {
                const ok = await persistSettings();
                if (ok) setNotifyMsg('提醒配置已保存！');
                else setNotifyErr('保存失败，请重试');
              } finally {
                setSaving(false);
              }
            }}
          >
            <Save size={15} />
            <span>仅保存配置</span>
          </button>
          <button type="button" className="btn btn-primary" disabled={testingNotify} onClick={handleTestNotify}>
            <Send size={15} />
            <span>{testingNotify ? '保存并发送中...' : '保存并发送测试提醒'}</span>
          </button>
        </div>
      </div>

      {/* Automatic Cloud Backup (WebDAV) Card */}
      <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <strong style={{ fontFamily: 'var(--font-serif)', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CloudUpload size={18} style={{ color: 'var(--accent)' }} />
            <span>自动云端备份（WebDAV 网盘 / NAS）</span>
          </strong>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
            开启后，服务器每天凌晨 03:30 会自动把文章数据库与全部图片、视频、音频打包上传到你的网盘或家用 NAS（支持坚果云、群晖、飞牛 NAS、Alist 等）。
          </p>
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: '0.92rem' }}>
          <input
            type="checkbox"
            checked={Boolean(settings.webdav_enabled)}
            onChange={(e) => updateField('webdav_enabled', e.target.checked ? 1 : 0)}
            style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
          />
          <span>开启每日自动云端备份</span>
        </label>

        <div>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            WebDAV 目录地址
          </label>
          <input
            type="url"
            className="input"
            placeholder="例如：https://dav.jianguoyun.com/dav/blog-backup/"
            value={settings.webdav_url || ''}
            onChange={(e) => updateField('webdav_url', e.target.value)}
          />
        </div>

        <div className="form-grid" style={{ marginBottom: 0 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              网盘 / WebDAV 账号
            </label>
            <input
              type="text"
              className="input"
              placeholder="例如：你的坚果云邮箱或 NAS 用户名"
              value={settings.webdav_username || ''}
              onChange={(e) => updateField('webdav_username', e.target.value)}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              应用专用密码
            </label>
            <input
              type="password"
              className="input"
              placeholder="坚果云在安全选项里生成应用密码"
              value={settings.webdav_password || ''}
              onChange={(e) => updateField('webdav_password', e.target.value)}
            />
          </div>
        </div>

        <div style={{ maxWidth: 220 }}>
          <label style={{ display: 'block', fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            云端最多保留份数（自动清理更早的备份）
          </label>
          <input
            type="number"
            min={1}
            max={30}
            className="input"
            value={settings.webdav_keep_count || 7}
            onChange={(e) => updateField('webdav_keep_count', Math.min(30, Math.max(1, Number(e.target.value) || 7)))}
          />
        </div>

        {(settings.webdav_last_backup_at || settings.webdav_last_status) && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--bg-soft)',
              fontSize: '0.84rem',
              color: 'var(--text-secondary)',
            }}
          >
            <div>上次备份时间：{settings.webdav_last_backup_at ? new Date(settings.webdav_last_backup_at).toLocaleString('zh-CN') : '尚未运行'}</div>
            {settings.webdav_last_status && <div style={{ marginTop: 4 }}>备份状态：{settings.webdav_last_status}</div>}
          </div>
        )}

        {cloudErr && <div style={{ color: 'var(--danger)', fontSize: '0.88rem' }}>{cloudErr}</div>}
        {cloudMsg && (
          <div style={{ color: 'var(--success)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.88rem' }}>
            <CheckCircle2 size={16} />
            <span>{cloudMsg}</span>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-soft"
            disabled={saving || runningCloudBackup}
            onClick={async () => {
              setCloudMsg('');
              setCloudErr('');
              setSaving(true);
              try {
                const ok = await persistSettings();
                if (ok) setCloudMsg('云端备份配置已保存！');
                else setCloudErr('保存失败，请重试');
              } finally {
                setSaving(false);
              }
            }}
          >
            <Save size={15} />
            <span>仅保存配置</span>
          </button>
          <button type="button" className="btn btn-primary" disabled={runningCloudBackup} onClick={handleRunCloudBackup}>
            <CloudUpload size={15} />
            <span>{runningCloudBackup ? '正在打包并上传云端...' : '保存并立即测试备份到云端'}</span>
          </button>
        </div>
      </div>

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

