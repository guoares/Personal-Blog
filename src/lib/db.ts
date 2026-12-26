import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { hashPassword } from './auth';
import { extractPlainText, detectHasVideo } from './html';
import type { AnalyticsSummary, Category, Comment, FriendLink, GalleryItem, MediaFile, Post, SiteSettings } from './types';

export function getDataDir(): string {
  const dir = process.env.DATA_DIR || path.join(process.cwd(), 'data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getUploadsDir(): string {
  const dir = path.join(getDataDir(), 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function getDbPath(): string {
  return path.join(getDataDir(), 'blog.db');
}

const globalForDb = globalThis as unknown as { __personalBlogDb?: Database.Database };

export function getDb(): Database.Database {
  if (globalForDb.__personalBlogDb) {
    return globalForDb.__personalBlogDb;
  }

  const dbPath = getDbPath();
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  initSchema(db);
  migrateSchema(db);
  seedIfEmpty(db);

  globalForDb.__personalBlogDb = db;
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      site_name TEXT NOT NULL DEFAULT '暖灯札记',
      site_subtitle TEXT NOT NULL DEFAULT '记录生活光影、阅读随想与日常点滴',
      site_url TEXT NOT NULL DEFAULT 'https://blog.bh9fdz.cn',
      blogger_name TEXT NOT NULL DEFAULT 'BH9FDZ',
      blogger_bio TEXT NOT NULL DEFAULT '热爱生活、喜欢用文字和镜头留住微小的光。在这里慢下来，写给未来的自己，也写给偶然路过的你。',
      blogger_avatar TEXT NOT NULL DEFAULT '/images/seed/avatar.jpg',
      welcome_quote TEXT NOT NULL DEFAULT '愿每一段安静阅读的时光，都能在喧嚣日常里为你留出一盏暖灯。',
      about_html TEXT NOT NULL DEFAULT '',
      wechat_id TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      github_url TEXT NOT NULL DEFAULT '',
      footer_text TEXT NOT NULL DEFAULT '© 2026 暖灯札记 · 用心记录每一段时光',
      icp_number TEXT NOT NULL DEFAULT '',
      comment_require_approval INTEGER NOT NULL DEFAULT 0,
      admin_username TEXT NOT NULL DEFAULT 'admin',
      admin_password_hash TEXT NOT NULL,
      notify_webhook_url TEXT NOT NULL DEFAULT '',
      notify_smtp_host TEXT NOT NULL DEFAULT '',
      notify_smtp_port INTEGER NOT NULL DEFAULT 465,
      notify_smtp_user TEXT NOT NULL DEFAULT '',
      notify_smtp_pass TEXT NOT NULL DEFAULT '',
      notify_email_to TEXT NOT NULL DEFAULT '',
      webdav_enabled INTEGER NOT NULL DEFAULT 0,
      webdav_url TEXT NOT NULL DEFAULT '',
      webdav_username TEXT NOT NULL DEFAULT '',
      webdav_password TEXT NOT NULL DEFAULT '',
      webdav_keep_count INTEGER NOT NULL DEFAULT 7,
      webdav_last_backup_at TEXT NOT NULL DEFAULT '',
      webdav_last_status TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      excerpt TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      content_html TEXT NOT NULL DEFAULT '',
      content_text TEXT NOT NULL DEFAULT '',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
      visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'password', 'private')),
      access_password TEXT NOT NULL DEFAULT '',
      password_hint TEXT NOT NULL DEFAULT '',
      is_pinned INTEGER NOT NULL DEFAULT 0,
      has_video INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      likes INTEGER NOT NULL DEFAULT 0,
      published_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      parent_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_email TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      is_admin_reply INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('approved', 'pending')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
      media_url TEXT NOT NULL,
      poster_url TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '光影记录',
      external_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS friend_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video', 'audio')),
      size INTEGER NOT NULL DEFAULT 0,
      url TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS visit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visit_date TEXT NOT NULL,
      path TEXT NOT NULL,
      device TEXT NOT NULL DEFAULT 'desktop',
      visitor_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_posts_status_pub ON posts(status, is_pinned DESC, published_at DESC);
    CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category_id);
    CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_visit_logs_date ON visit_logs(visit_date);
    CREATE INDEX IF NOT EXISTS idx_visit_logs_date_hash ON visit_logs(visit_date, visitor_hash);
  `);
}

function addColumnIfMissing(db: Database.Database, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrateSchema(db: Database.Database) {
  // Post visibility & password lock columns
  addColumnIfMissing(db, 'posts', 'visibility', "TEXT NOT NULL DEFAULT 'public'");
  addColumnIfMissing(db, 'posts', 'access_password', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'posts', 'password_hint', "TEXT NOT NULL DEFAULT ''");

  // Notification & WebDAV cloud backup settings columns
  addColumnIfMissing(db, 'site_settings', 'notify_webhook_url', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'notify_smtp_host', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'notify_smtp_port', 'INTEGER NOT NULL DEFAULT 465');
  addColumnIfMissing(db, 'site_settings', 'notify_smtp_user', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'notify_smtp_pass', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'notify_email_to', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'webdav_enabled', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'site_settings', 'webdav_url', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'webdav_username', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'webdav_password', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'webdav_keep_count', 'INTEGER NOT NULL DEFAULT 7');
  addColumnIfMissing(db, 'site_settings', 'webdav_last_backup_at', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'site_settings', 'webdav_last_status', "TEXT NOT NULL DEFAULT ''");

  // Upgrade media_files CHECK constraint to allow 'audio' on pre-existing databases
  const mediaTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'media_files'")
    .get() as { sql?: string } | undefined;
  if (mediaTable?.sql && !mediaTable.sql.includes("'audio'")) {
    db.exec(`
      BEGIN TRANSACTION;
      CREATE TABLE media_files_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video', 'audio')),
        size INTEGER NOT NULL DEFAULT 0,
        url TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      INSERT INTO media_files_new (id, filename, original_name, mime_type, media_type, size, url, created_at)
      SELECT id, filename, original_name, mime_type, media_type, size, url, created_at FROM media_files;
      DROP TABLE media_files;
      ALTER TABLE media_files_new RENAME TO media_files;
      COMMIT;
    `);
  }
}

function seedIfEmpty(db: Database.Database) {
  const settingsRow = db.prepare('SELECT id FROM site_settings WHERE id = 1').get();
  if (!settingsRow) {
    const defaultPassword = process.env.ADMIN_INITIAL_PASSWORD || 'Blog2026!';
    const aboutHtml = `
      <h2>你好，欢迎来到我的个人空间</h2>
      <p>这里是一个安静、没有广告和算法打扰的小角落。我会在这里记录生活里的微小观察、读过的好书、旅途中的光影照片与短视频，以及偶尔冒出来的思考。</p>
      <blockquote><p>「文字和镜头一样，都是把流动的时间温柔收藏起来的方式。」</p></blockquote>
      <h3>你可以如何修改这里？</h3>
      <p>登录管理后台（点击页脚或访问 <strong>/admin</strong>），进入<strong>「网站设置」</strong>即可像编辑文档一样随时修改博客名称、头像、这段自我介绍以及联系方式，无需懂任何代码。</p>
    `.trim();

    db.prepare(`
      INSERT INTO site_settings (
        id, site_name, site_subtitle, site_url, blogger_name, blogger_bio,
        blogger_avatar, welcome_quote, about_html, wechat_id, email, github_url,
        footer_text, icp_number, comment_require_approval, admin_username, admin_password_hash
      ) VALUES (
        1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?
      )
    `).run(
      '暖灯札记',
      '记录生活光影、阅读随想与日常点滴',
      process.env.SITE_URL || 'https://blog.bh9fdz.cn',
      'BH9FDZ',
      '热爱生活、喜欢用文字和镜头留住微小的光。在这里慢下来，写给未来的自己，也写给偶然路过的你。',
      '/images/seed/avatar.jpg',
      '愿每一段安静阅读的时光，都能在喧嚣日常里为你留出一盏暖灯。',
      aboutHtml,
      '',
      '',
      '',
      '© 2026 暖灯札记 · 用心记录每一段时光',
      '',
      process.env.ADMIN_INITIAL_USERNAME || 'admin',
      hashPassword(defaultPassword)
    );
  }

  const catCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  if (catCount === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
    );
    insertCat.run('生活随笔', 'life', '日常感悟、慢生活与人间烟火', 1);
    insertCat.run('读书观影', 'reading', '读过的好书、看过的电影与摘录', 2);
    insertCat.run('旅途光影', 'travel', '走过的山川湖海与街头影像', 3);
    insertCat.run('视频日志', 'vlog', '用动态影像记录值得回味的瞬间', 4);
  }

  const postCount = (db.prepare('SELECT COUNT(*) as c FROM posts').get() as { c: number }).c;
  if (postCount === 0) {
    const cats = db.prepare('SELECT id, slug FROM categories').all() as { id: number; slug: string }[];
    const catMap = new Map(cats.map((c) => [c.slug, c.id]));

    const now = new Date();
    const d1 = new Date(now.getTime() - 1000 * 60 * 60 * 6).toISOString();
    const d2 = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 3).toISOString();
    const d3 = new Date(now.getTime() - 1000 * 60 * 60 * 24 * 7).toISOString();

    const insertPost = db.prepare(`
      INSERT INTO posts (
        title, slug, excerpt, cover_image, content_html, content_text,
        category_id, tags, status, is_pinned, has_video, views, likes,
        published_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?, ?, ?)
    `);

    const p1Html = `
      <p>很高兴你推开这扇门，来到我的个人博客。在这个信息飞速滑过的时代，我一直想拥有一处完全属于自己的、安静清爽的阅读角落。</p>
      <h2>为手机阅读而生的温暖质感</h2>
      <p>大多数时候，我们都是在通勤路上、午后茶歇或睡前，用手机打开一篇文章慢慢读完。因此这座小站从第一天起就重点打磨了手机上的阅读体验：温润不刺眼的宣纸底色、恰到好处的行距留白、一键切换夜间护眼模式，还能在底部随时调整字号大小。</p>
      <blockquote><p>好的文字值得被认真安放，好的排版会让阅读本身成为一种休息。</p></blockquote>
      <h2>写完文章，顺手分享到朋友圈</h2>
      <p>每篇文章的底部都准备了<strong>「分享到朋友圈」</strong>按钮：点一下就能自动生成一张带封面图、文章金句与专属二维码的精致海报，长按保存就能发朋友圈；也可以一键复制整理好的推荐文案与链接。</p>
      <h2>图片、视频都能轻松发布</h2>
      <p>无论是随手拍下的风景照片，还是手机录制的日常短视频，都可以在后台编辑器里直接上传并插入文章正文，也可以发到「光影与作品」馆中独立展示。</p>
      <p>欢迎在下方留言区留下你的第一条脚印，也祝你在这里读得舒心。</p>
    `.trim();

    const p2Html = `
      <p>立秋之后最喜欢的事情，就是趁着晴朗的午后往山里走一走。石板路被几十年的脚步磨得温润发亮，村口那棵老银杏已经悄悄染上一层暖金色。</p>
      <h2>慢下来的山村时光</h2>
      <p>傍晚四点半的阳光斜斜地洒在土墙和青瓦上，远处几缕炊烟慢慢升起。在这里没有人催着你赶进度，连风吹过树叶的声音都显得格外清晰。</p>
      <p><img src="/images/seed/autumn.jpg" alt="秋日银杏山村小径" /></p>
      <h2>把好风景装进口袋</h2>
      <p>回程的路上，我在本子上记下了几句零碎的话：生活不必总是宏大叙事，一顿热乎的晚饭、一场不期而遇的晚霞、一段安静的散步，就已经足够撑起一整周的好心情。</p>
    `.trim();

    const p3Html = `
      <p>周末的下午没有安排外出，泡了一壶焙火轻乌龙，坐在窗边把搁置了半个月的一本散文集翻完了最后几章。</p>
      <h2>为什么纸质书和长文章依然迷人</h2>
      <p>短视频可以在十五秒内带来刺激，但只有安安静静读完几千字，思绪才真正沉淀下来。合上书页的时候，阳光刚好从亚麻窗帘的缝隙里移到木凳边。</p>
      <p><img src="/images/seed/tea.jpg" alt="午后窗边的乌龙茶与书" /></p>
      <h2>最近喜欢的几句话</h2>
      <ul>
        <li>慢慢来，好戏都在烟火里。</li>
        <li>保持好奇心，是对抗生活乏味最好的解药。</li>
        <li>把自己照顾好，再去拥抱更辽阔的世界。</li>
      </ul>
    `.trim();

    insertPost.run(
      '欢迎来到我的新家：一盏温暖清爽的阅读小灯',
      'welcome-to-my-blog',
      '在这个信息飞速滑过的时代，为自己建一处安静、适合手机慢慢读的个人博客，记录文字、光影与生活里的微小闪光。',
      '/images/seed/desk.jpg',
      p1Html,
      extractPlainText(p1Html),
      catMap.get('life') || null,
      JSON.stringify(['开篇', '生活记录', '阅读']),
      1,
      detectHasVideo(p1Html) ? 1 : 0,
      128,
      19,
      d1,
      d1,
      d1
    );

    insertPost.run(
      '深秋进山记：石板路、老银杏与傍晚四点半的阳光',
      'autumn-mountain-walk',
      '趁着秋高气爽走了一趟山间老村，在金色银杏与袅袅炊烟里，重新找回慢下来的生活节奏。',
      '/images/seed/autumn.jpg',
      p2Html,
      extractPlainText(p2Html),
      catMap.get('travel') || null,
      JSON.stringify(['秋游', '摄影', '慢生活']),
      0,
      0,
      86,
      14,
      d2,
      d2,
      d2
    );

    insertPost.run(
      '午后茶歇与一本书：在安静里恢复能量',
      'afternoon-tea-and-reading',
      '没有安排出门的周末，一壶热茶、半窗斜阳和一本读了很久的散文集，就是最治愈的充电方式。',
      '/images/seed/tea.jpg',
      p3Html,
      extractPlainText(p3Html),
      catMap.get('reading') || null,
      JSON.stringify(['读书笔记', '茶歇', '治愈']),
      0,
      0,
      64,
      11,
      d3,
      d3,
      d3
    );

    const firstPost = db.prepare("SELECT id FROM posts WHERE slug = 'welcome-to-my-blog'").get() as
      | { id: number }
      | undefined;
    if (firstPost) {
      db.prepare(`
        INSERT INTO comments (post_id, parent_id, author_name, author_email, content, is_admin_reply, status, created_at)
        VALUES (?, NULL, ?, ?, ?, 0, 'approved', ?)
      `).run(
        firstPost.id,
        '路过的读者',
        '',
        '排版好舒服！手机上读起来眼睛一点也不累，期待后续更新更多生活记录和视频。',
        d1
      );
    }
  }

  const galleryCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_items').get() as { c: number }).c;
  if (galleryCount === 0) {
    const nowIso = new Date().toISOString();
    const insertGallery = db.prepare(`
      INSERT INTO gallery_items (title, description, media_type, media_url, poster_url, category, external_url, sort_order, created_at)
      VALUES (?, ?, 'image', ?, '', ?, '', ?, ?)
    `);
    insertGallery.run(
      '晨光书桌',
      '清晨八点半的阳光斜斜落在本子上，手冲咖啡冒着淡淡热气，是一天里最安静的开始。',
      '/images/seed/desk.jpg',
      '日常光影',
      1,
      nowIso
    );
    insertGallery.run(
      '山村秋色',
      '老银杏把石板路铺成了金色，远山薄雾轻笼，按下快门的一刻时间仿佛慢了一拍。',
      '/images/seed/autumn.jpg',
      '旅途摄影',
      2,
      nowIso
    );
    insertGallery.run(
      '窗边茶歇',
      '亚麻窗帘透进细碎的午后光斑，一杯热茶配半卷闲书，足够消磨整个周日。',
      '/images/seed/tea.jpg',
      '生活美学',
      3,
      nowIso
    );
  }

  const linkCount = (db.prepare('SELECT COUNT(*) as c FROM friend_links').get() as { c: number }).c;
  if (linkCount === 0) {
    const nowIso = new Date().toISOString();
    const insertLink = db.prepare(`
      INSERT INTO friend_links (name, url, description, icon, sort_order, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `);
    insertLink.run('小沟则论坛', 'https://bbs.guoclub.com', '交流分享与社区讨论空间', '💬', 1, nowIso);
    insertLink.run('个人导航主页', 'https://home.guoclub.com', '常用服务与工具快捷入口', '🧭', 2, nowIso);
  }
}

// Query Helpers
export function getSiteSettings(includeSecrets = false): SiteSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as SiteSettings;
  if (!includeSecrets) {
    const {
      admin_password_hash: _a,
      notify_webhook_url: _b,
      notify_smtp_pass: _c,
      webdav_password: _d,
      ...safe
    } = row;
    return {
      ...safe,
      notify_webhook_url: '',
      notify_smtp_pass: '',
      webdav_password: '',
    };
  }
  return row;
}

export function getAdminSiteSettings(): SiteSettings {
  const db = getDb();
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as SiteSettings;
  const { admin_password_hash: _, ...adminSafe } = row;
  return adminSafe;
}

export function getCategoriesWithCount(publishedOnly = true): Category[] {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const where = publishedOnly
    ? "AND p.status = 'published' AND p.published_at <= ? AND p.visibility != 'private'"
    : '';
  const params = publishedOnly ? [nowIso] : [];
  return db
    .prepare(`
      SELECT c.*, COUNT(p.id) as post_count
      FROM categories c
      LEFT JOIN posts p ON p.category_id = c.id ${where}
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.id ASC
    `)
    .all(...params) as Category[];
}

export function parsePostRow(row: Record<string, unknown>, stripPassword = false): Post {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(String(row.tags || '[]'));
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  const post = {
    ...(row as unknown as Post),
    visibility: (row.visibility as Post['visibility']) || 'public',
    tags,
  };
  if (stripPassword) {
    delete post.access_password;
  }
  return post;
}

export function getPublishedPosts(options?: {
  categorySlug?: string;
  tag?: string;
  limit?: number;
  offset?: number;
  excludePassword?: boolean;
}): Post[] {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const conditions = [
    "p.status = 'published'",
    'p.published_at <= ?',
    options?.excludePassword ? "p.visibility = 'public'" : "p.visibility != 'private'",
  ];
  const params: unknown[] = [nowIso];

  if (options?.categorySlug) {
    conditions.push('c.slug = ?');
    params.push(options.categorySlug);
  }
  if (options?.tag) {
    conditions.push('p.tags LIKE ?');
    params.push(`%"${options.tag}"%`);
  }

  let sql = `
    SELECT p.*, c.name as category_name, c.slug as category_slug,
           (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id AND cm.status = 'approved') as comment_count
    FROM posts p
    LEFT JOIN categories c ON c.id = p.category_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY p.is_pinned DESC, p.published_at DESC, p.id DESC
  `;

  if (options?.limit) {
    sql += ' LIMIT ?';
    params.push(options.limit);
    if (options.offset) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }
  }

  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map((r) => parsePostRow(r, true));
}

export function getPopularPosts(limit = 10): Post[] {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const rows = db
    .prepare(`
      SELECT p.*,
             (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id AND cm.status = 'approved') as comment_count
      FROM posts p
      WHERE p.status = 'published' AND p.published_at <= ? AND p.visibility != 'private'
      ORDER BY p.views DESC, p.likes DESC, p.published_at DESC, p.id DESC
      LIMIT ?
    `)
    .all(nowIso, limit) as Record<string, unknown>[];
  return rows.map((r) => parsePostRow(r, true));
}

export function getPostBySlug(slug: string, includeUnpublished = false): Post | null {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const statusFilter = includeUnpublished
    ? ''
    : "AND p.status = 'published' AND p.published_at <= ? AND p.visibility != 'private'";
  const params: unknown[] = includeUnpublished ? [slug] : [slug, nowIso];
  const row = db
    .prepare(`
      SELECT p.*, c.name as category_name, c.slug as category_slug,
             (SELECT COUNT(*) FROM comments cm WHERE cm.post_id = p.id AND cm.status = 'approved') as comment_count
      FROM posts p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.slug = ? ${statusFilter}
    `)
    .get(...params) as Record<string, unknown> | undefined;
  return row ? parsePostRow(row, false) : null;
}

export function getAdjacentPosts(publishedAt: string, id: number): {
  prev: { title: string; slug: string } | null;
  next: { title: string; slug: string } | null;
} {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const prev = db
    .prepare(`
      SELECT title, slug FROM posts
      WHERE status = 'published' AND published_at <= ? AND visibility != 'private'
        AND (published_at < ? OR (published_at = ? AND id < ?))
      ORDER BY published_at DESC, id DESC LIMIT 1
    `)
    .get(nowIso, publishedAt, publishedAt, id) as { title: string; slug: string } | undefined;

  const next = db
    .prepare(`
      SELECT title, slug FROM posts
      WHERE status = 'published' AND published_at <= ? AND visibility != 'private'
        AND (published_at > ? OR (published_at = ? AND id > ?))
      ORDER BY published_at ASC, id ASC LIMIT 1
    `)
    .get(nowIso, publishedAt, publishedAt, id) as { title: string; slug: string } | undefined;

  return { prev: prev || null, next: next || null };
}

export function getApprovedComments(postId: number): Comment[] {
  const db = getDb();
  return db
    .prepare(`
      SELECT id, post_id, parent_id, author_name, '' as author_email, content, is_admin_reply, status, created_at
      FROM comments
      WHERE post_id = ? AND status = 'approved'
      ORDER BY created_at ASC, id ASC
    `)
    .all(postId) as Comment[];
}

export function getGalleryItems(): GalleryItem[] {
  const db = getDb();
  return db
    .prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC, created_at DESC, id DESC')
    .all() as GalleryItem[];
}

export function getFriendLinks(activeOnly = true): FriendLink[] {
  const db = getDb();
  const where = activeOnly ? 'WHERE is_active = 1' : '';
  return db
    .prepare(`SELECT * FROM friend_links ${where} ORDER BY sort_order ASC, id ASC`)
    .all() as FriendLink[];
}

export function getAllTags(): { name: string; count: number }[] {
  const db = getDb();
  const nowIso = new Date().toISOString();
  const rows = db
    .prepare("SELECT tags FROM posts WHERE status = 'published' AND published_at <= ? AND visibility != 'private'")
    .all(nowIso) as { tags: string }[];
  const map = new Map<string, number>();
  for (const r of rows) {
    try {
      const arr = JSON.parse(r.tags || '[]');
      if (Array.isArray(arr)) {
        for (const t of arr) {
          const name = String(t).trim();
          if (name) map.set(name, (map.get(name) || 0) + 1);
        }
      }
    } catch {
      // ignore invalid json
    }
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function getMediaFiles(): MediaFile[] {
  const db = getDb();
  return db
    .prepare('SELECT * FROM media_files ORDER BY created_at DESC, id DESC')
    .all() as MediaFile[];
}

// Privacy-friendly visitor analytics helpers (auto-pruned to 90 days)
export function getLocalDateStr(date = new Date()): string {
  // Format in Asia/Shanghai (+8) so "today" & "this month" match China local time
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

let lastPruneTime = 0;

export function recordVisit(params: { path: string; device: 'mobile' | 'desktop'; visitorHash: string }) {
  const db = getDb();
  const now = new Date();
  const visitDate = getLocalDateStr(now);
  db.prepare(
    'INSERT INTO visit_logs (visit_date, path, device, visitor_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(visitDate, params.path.slice(0, 180), params.device, params.visitorHash, now.toISOString());

  // Prune records older than 90 days at most once per hour
  if (Date.now() - lastPruneTime > 3600_000) {
    lastPruneTime = Date.now();
    const cutoffDate = getLocalDateStr(new Date(Date.now() - 90 * 86400_000));
    db.prepare('DELETE FROM visit_logs WHERE visit_date < ?').run(cutoffDate);
  }
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const db = getDb();
  const today = getLocalDateStr();
  const monthPrefix = `${today.slice(0, 7)}%`;

  const todayRow = db
    .prepare(
      'SELECT COUNT(*) as pv, COUNT(DISTINCT visitor_hash) as uv FROM visit_logs WHERE visit_date = ?'
    )
    .get(today) as { pv: number; uv: number };

  const monthRow = db
    .prepare(
      'SELECT COUNT(*) as pv, COUNT(DISTINCT visitor_hash) as uv FROM visit_logs WHERE visit_date LIKE ?'
    )
    .get(monthPrefix) as { pv: number; uv: number };

  const deviceRows = db
    .prepare(
      'SELECT device, COUNT(*) as cnt FROM visit_logs WHERE visit_date LIKE ? GROUP BY device'
    )
    .all(monthPrefix) as Array<{ device: string; cnt: number }>;

  let mobileCount = 0;
  let desktopCount = 0;
  for (const r of deviceRows) {
    if (r.device === 'mobile') mobileCount += r.cnt;
    else desktopCount += r.cnt;
  }
  const totalDevice = mobileCount + desktopCount;
  const mobilePct = totalDevice > 0 ? Math.round((mobileCount / totalDevice) * 100) : 0;
  const desktopPct = totalDevice > 0 ? 100 - mobilePct : 0;

  // Last 7 days trend (single aggregated query, full YYYY-MM-DD dates)
  const oldestDate = getLocalDateStr(new Date(Date.now() - 6 * 86400_000));
  const trendRows = db
    .prepare(
      'SELECT visit_date, COUNT(*) as pv, COUNT(DISTINCT visitor_hash) as uv FROM visit_logs WHERE visit_date >= ? GROUP BY visit_date'
    )
    .all(oldestDate) as Array<{ visit_date: string; pv: number; uv: number }>;
  const trendMap = new Map(trendRows.map((r) => [r.visit_date, r]));

  const daily_trend: Array<{ date: string; pv: number; uv: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dStr = getLocalDateStr(new Date(Date.now() - i * 86400_000));
    const r = trendMap.get(dStr);
    daily_trend.push({ date: dStr, pv: r?.pv || 0, uv: r?.uv || 0 });
  }

  return {
    today_pv: todayRow?.pv || 0,
    today_uv: todayRow?.uv || 0,
    month_pv: monthRow?.pv || 0,
    month_uv: monthRow?.uv || 0,
    mobile_pct: mobilePct,
    desktop_pct: desktopPct,
    daily_trend,
  };
}

