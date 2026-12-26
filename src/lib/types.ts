export type PostVisibility = 'public' | 'password' | 'private';

export interface SiteSettings {
  site_name: string;
  site_subtitle: string;
  site_url: string;
  blogger_name: string;
  blogger_bio: string;
  blogger_avatar: string;
  welcome_quote: string;
  about_html: string;
  wechat_id: string;
  email: string;
  github_url: string;
  footer_text: string;
  icp_number: string;
  comment_require_approval: number;
  admin_username: string;
  admin_password_hash?: string;
  // Notification settings
  notify_webhook_url: string;
  notify_smtp_host: string;
  notify_smtp_port: number;
  notify_smtp_user: string;
  notify_smtp_pass: string;
  notify_email_to: string;
  // Cloud WebDAV backup settings
  webdav_enabled: number;
  webdav_url: string;
  webdav_username: string;
  webdav_password: string;
  webdav_keep_count: number;
  webdav_last_backup_at: string;
  webdav_last_status: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  post_count?: number;
}

export interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  cover_image: string;
  content_html: string;
  content_text: string;
  category_id: number | null;
  category_name?: string;
  category_slug?: string;
  tags: string[];
  status: 'draft' | 'published';
  visibility: PostVisibility;
  access_password?: string;
  password_hint?: string;
  is_pinned: number;
  has_video: number;
  views: number;
  likes: number;
  comment_count?: number;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: number;
  post_id: number;
  post_title?: string;
  post_slug?: string;
  parent_id: number | null;
  author_name: string;
  author_email: string;
  content: string;
  is_admin_reply: number;
  status: 'approved' | 'pending';
  created_at: string;
}

export interface GalleryItem {
  id: number;
  title: string;
  description: string;
  media_type: 'image' | 'video';
  media_url: string;
  poster_url: string;
  category: string;
  external_url: string;
  sort_order: number;
  created_at: string;
}

export interface FriendLink {
  id: number;
  name: string;
  url: string;
  description: string;
  icon: string;
  sort_order: number;
  is_active: number;
  created_at: string;
}

export interface MediaFile {
  id: number;
  filename: string;
  original_name: string;
  mime_type: string;
  media_type: 'image' | 'video' | 'audio';
  size: number;
  url: string;
  created_at: string;
}

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

export interface AnalyticsSummary {
  today_pv: number;
  today_uv: number;
  month_pv: number;
  month_uv: number;
  mobile_pct: number;
  desktop_pct: number;
  daily_trend: Array<{ date: string; pv: number; uv: number }>;
}
