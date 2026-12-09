import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import {
  type AuthenticatedRequest,
  checkRateLimit,
  clearSession,
  createSession,
  getAuthenticatedAdmin,
  hasAnyAdminUser,
  hashPassword,
  requireAdmin,
  resetRateLimit,
  verifyCsrf,
  verifyPassword,
} from './auth.ts';
import { db, logActivity, UPLOADS_DIR } from './db.ts';
import { extractSoundCloudUrl, sanitizeCustomCss, sanitizeRichText, sanitizeUrl, slugify } from './sanitize.ts';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
]);

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/x-icon': '.ico',
  'image/vnd.microsoft.icon': '.ico',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = MIME_EXTENSIONS[file.mimetype] || '.bin';
    const randomName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getAllSettingsMap(): Record<string, unknown> {
  const rows = db.prepare('SELECT key, value_json FROM site_settings').all() as Array<{
    key: string;
    value_json: string;
  }>;
  const result: Record<string, unknown> = {};
  for (const row of rows) {
    if (row.key.startsWith('_')) continue;
    result[row.key] = parseJsonSafe(row.value_json, {});
  }
  return result;
}

interface ProjectRow {
  id: number;
  title: string;
  slug: string;
  summary: string;
  description_html: string;
  thumbnail_url: string;
  video_url: string;
  tools_json: string;
  project_date: string;
  external_url: string;
  repo_url: string;
  client: string;
  role: string;
  status: string;
  featured: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function hydrateProjects(rows: ProjectRow[]) {
  if (rows.length === 0) return [];
  const catStmt = db.prepare(`
    SELECT c.id, c.name, c.slug
    FROM project_categories c
    JOIN project_category_map m ON m.category_id = c.id
    WHERE m.project_id = ?
    ORDER BY c.sort_order ASC, c.name ASC
  `);
  const mediaStmt = db.prepare(`
    SELECT id, media_type, url, caption, sort_order
    FROM project_media
    WHERE project_id = ?
    ORDER BY sort_order ASC, id ASC
  `);

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    descriptionHtml: row.description_html,
    thumbnailUrl: row.thumbnail_url,
    videoUrl: row.video_url,
    tools: parseJsonSafe<string[]>(row.tools_json, []),
    projectDate: row.project_date,
    externalUrl: row.external_url,
    repoUrl: row.repo_url,
    client: row.client,
    role: row.role,
    status: row.status,
    featured: Boolean(row.featured),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    categories: catStmt.all(row.id) as Array<{ id: number; name: string; slug: string }>,
    media: mediaStmt.all(row.id) as Array<{
      id: number;
      media_type: string;
      url: string;
      caption: string;
      sort_order: number;
    }>,
  }));
}

function uniqueProjectSlug(baseTitle: string, excludeId?: number): string {
  const base = slugify(baseTitle);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId
      ? (db.prepare('SELECT id FROM projects WHERE slug = ? AND id != ?').get(candidate, excludeId) as { id: number } | undefined)
      : (db.prepare('SELECT id FROM projects WHERE slug = ?').get(candidate) as { id: number } | undefined);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

function uniquePageSlug(baseTitle: string, excludeId?: number): string {
  const base = slugify(baseTitle);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId
      ? (db.prepare('SELECT id FROM pages WHERE slug = ? AND id != ?').get(candidate, excludeId) as { id: number } | undefined)
      : (db.prepare('SELECT id FROM pages WHERE slug = ?').get(candidate) as { id: number } | undefined);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export function registerRoutes(app: express.Application): void {
  // Safe static media serving with strict path confinement
  app.get('/uploads/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename || '');
    if (!safeName || safeName.startsWith('.')) {
      res.status(404).end();
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, safeName);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).end();
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).end();
      return;
    }
    res.sendFile(resolvedPath);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // AUTH ROUTES
  // ──────────────────────────────────────────────────────────────────────────
  app.get('/api/auth/status', (req, res) => {
    const admin = getAuthenticatedAdmin(req);
    const hasAdmin = hasAnyAdminUser();
    const envPasswordSet = Boolean((process.env.ADMIN_PASSWORD || '').trim());
    res.json({
      authenticated: Boolean(admin),
      username: admin?.username || null,
      needsSetup: !hasAdmin && !envPasswordSet,
      defaultUsernameHint: (process.env.ADMIN_USERNAME || 'saran').trim(),
    });
  });

  app.post('/api/auth/setup', verifyCsrf, (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const envPasswordSet = Boolean((process.env.ADMIN_PASSWORD || '').trim());
    if (hasAnyAdminUser() || envPasswordSet) {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : 'saran';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (username.length < 2 || username.length > 48) {
      res.status(400).json({ error: 'Username must be between 2 and 48 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const info = db
      .prepare('INSERT INTO admin_users (username, password_hash, salt) VALUES (?, ?, ?)')
      .run(username, hash, salt);

    resetRateLimit(req);
    createSession(Number(info.lastInsertRowid), res, req);
    logActivity('setup', 'admin', `Claimed initial administrator account (${username})`);
    res.json({ ok: true, username });
  });

  app.post('/api/auth/login', verifyCsrf, (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT id, username, password_hash, salt FROM admin_users WHERE username = ?')
      .get(username) as
      | { id: number; username: string; password_hash: string; salt: string }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash, user.salt)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    resetRateLimit(req);
    createSession(user.id, res, req);
    logActivity('login', 'admin', `Administrator signed in (${user.username})`);
    res.json({ ok: true, username: user.username });
  });

  app.post('/api/auth/logout', verifyCsrf, (req, res) => {
    clearSession(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/change-password', requireAdmin, verifyCsrf, (req: AuthenticatedRequest, res) => {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!currentPassword || newPassword.length < 8) {
      res.status(400).json({ error: 'Current password and a new password of at least 8 characters are required.' });
      return;
    }
    const user = db
      .prepare('SELECT id, username, password_hash, salt FROM admin_users WHERE id = ?')
      .get(req.adminUser!.id) as { id: number; username: string; password_hash: string; salt: string } | undefined;

    if (!user || !verifyPassword(currentPassword, user.password_hash, user.salt)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { hash, salt } = hashPassword(newPassword);
    db.prepare("UPDATE admin_users SET password_hash = ?, salt = ?, updated_at = datetime('now') WHERE id = ?")
      .run(hash, salt, user.id);
    db.prepare('DELETE FROM admin_sessions WHERE admin_id = ?').run(user.id);
    createSession(user.id, res, req);
    logActivity('security', 'admin', 'Updated administrator password');
    res.json({ ok: true });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC PORTFOLIO ROUTES
  // ──────────────────────────────────────────────────────────────────────────
  app.get('/api/public/bootstrap', (req, res) => {
    const settings = getAllSettingsMap();
    const admin = getAuthenticatedAdmin(req);
    const navigation = db
      .prepare('SELECT * FROM navigation_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC')
      .all();
    const pages = db
      .prepare('SELECT id, slug, title, description, hero_heading, hero_subheading FROM pages WHERE published = 1 ORDER BY sort_order ASC, id ASC')
      .all();
    const categories = db
      .prepare(`
        SELECT c.id, c.name, c.slug, c.description, c.sort_order,
          (SELECT COUNT(*) FROM project_category_map m JOIN projects p ON p.id = m.project_id WHERE m.category_id = c.id AND p.status = 'published') as project_count
        FROM project_categories c
        ORDER BY c.sort_order ASC, c.name ASC
      `)
      .all();

    const featuredProjectsRaw = db
      .prepare("SELECT * FROM projects WHERE status = 'published' ORDER BY featured DESC, sort_order ASC, id DESC LIMIT 6")
      .all() as ProjectRow[];

    const artwork = (
      db.prepare('SELECT * FROM artwork ORDER BY featured DESC, sort_order ASC, id DESC LIMIT 6').all() as Array<
        Record<string, unknown>
      >
    ).map((a) => ({
      ...a,
      processImages: parseJsonSafe<string[]>(a.process_images_json as string, []),
      featured: Boolean(a.featured),
    }));

    const music = (
      db.prepare('SELECT * FROM music_releases ORDER BY featured DESC, sort_order ASC, id DESC LIMIT 4').all() as Array<
        Record<string, unknown>
      >
    ).map((m) => ({
      ...m,
      tracks: parseJsonSafe(m.tracks_json as string, []),
      featured: Boolean(m.featured),
    }));

    const socialPosts = (
      db
        .prepare(`
        SELECT * FROM social_posts
        WHERE hidden = 0
          AND (scheduled_for IS NULL OR scheduled_for = '' OR datetime(scheduled_for) <= datetime('now'))
        ORDER BY pinned DESC, featured DESC, sort_order ASC, published_at DESC
        LIMIT 6
      `)
        .all() as Array<Record<string, unknown>>
    ).map((p) => ({
      ...p,
      pinned: Boolean(p.pinned),
      featured: Boolean(p.featured),
      hidden: Boolean(p.hidden),
    }));

    const socialAccounts = db
      .prepare('SELECT id, platform, handle, profile_url, connected, display_on_site, api_mode, last_synced_at FROM social_accounts WHERE display_on_site = 1')
      .all();

    res.json({
      settings,
      navigation,
      pages,
      categories,
      featuredProjects: hydrateProjects(featuredProjectsRaw),
      featuredArtwork: artwork,
      featuredMusic: music,
      featuredSocialPosts: socialPosts,
      socialAccounts,
      isAdminAuthenticated: Boolean(admin),
    });
  });

  app.get('/api/public/projects', (req, res) => {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const featuredOnly = req.query.featured === '1' || req.query.featured === 'true';

    let rows: ProjectRow[];
    if (category && category !== 'all') {
      rows = db
        .prepare(`
          SELECT DISTINCT p.*
          FROM projects p
          JOIN project_category_map m ON m.project_id = p.id
          JOIN project_categories c ON c.id = m.category_id
          WHERE p.status = 'published' AND (c.slug = ? OR CAST(c.id AS TEXT) = ?)
          ORDER BY p.featured DESC, p.sort_order ASC, p.id DESC
        `)
        .all(category, category) as ProjectRow[];
    } else {
      rows = db
        .prepare("SELECT * FROM projects WHERE status = 'published' ORDER BY featured DESC, sort_order ASC, id DESC")
        .all() as ProjectRow[];
    }

    let hydrated = hydrateProjects(rows);
    if (featuredOnly) {
      hydrated = hydrated.filter((p) => p.featured);
    }
    if (search) {
      hydrated = hydrated.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.summary.toLowerCase().includes(search) ||
          p.tools.some((t) => t.toLowerCase().includes(search)) ||
          p.categories.some((c) => c.name.toLowerCase().includes(search))
      );
    }

    const categories = db
      .prepare(`
        SELECT c.id, c.name, c.slug, c.description, c.sort_order,
          (SELECT COUNT(*) FROM project_category_map m JOIN projects p ON p.id = m.project_id WHERE m.category_id = c.id AND p.status = 'published') as project_count
        FROM project_categories c
        ORDER BY c.sort_order ASC, c.name ASC
      `)
      .all();

    res.json({ projects: hydrated, categories });
  });

  app.get('/api/public/projects/:slug', (req, res) => {
    const row = db
      .prepare("SELECT * FROM projects WHERE slug = ? AND status = 'published'")
      .get(req.params.slug) as ProjectRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const [project] = hydrateProjects([row]);
    res.json({ project });
  });

  app.get('/api/public/experience', (_req, res) => {
    const experience = (
      db.prepare('SELECT * FROM experience ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((e) => ({
      ...e,
      isCurrent: Boolean(e.is_current),
      skills: parseJsonSafe<string[]>(e.skills_json as string, []),
    }));

    const education = (
      db.prepare('SELECT * FROM education ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((ed) => ({
      ...ed,
      achievements: parseJsonSafe<string[]>(ed.achievements_json as string, []),
    }));

    res.json({ experience, education });
  });

  app.get('/api/public/artwork', (_req, res) => {
    const artwork = (
      db.prepare('SELECT * FROM artwork ORDER BY featured DESC, sort_order ASC, id DESC').all() as Array<
        Record<string, unknown>
      >
    ).map((a) => ({
      ...a,
      processImages: parseJsonSafe<string[]>(a.process_images_json as string, []),
      featured: Boolean(a.featured),
    }));
    const collections = Array.from(new Set(artwork.map((a) => String((a as Record<string, unknown>).collection || 'General'))));
    res.json({ artwork, collections });
  });

  app.get('/api/public/music', (_req, res) => {
    const releases = (
      db.prepare('SELECT * FROM music_releases ORDER BY featured DESC, sort_order ASC, id DESC').all() as Array<
        Record<string, unknown>
      >
    ).map((m) => ({
      ...m,
      tracks: parseJsonSafe(m.tracks_json as string, []),
      featured: Boolean(m.featured),
    }));
    res.json({ releases });
  });

  app.get('/api/public/social', (_req, res) => {
    const accounts = (
      db
        .prepare(
          'SELECT id, platform, handle, profile_url, connected, display_on_site, api_mode, last_synced_at FROM social_accounts WHERE display_on_site = 1 ORDER BY id ASC'
        )
        .all() as Array<Record<string, unknown>>
    ).map((a) => ({
      ...a,
      platform: String(a.platform || ''),
      connected: Boolean(a.connected),
      displayOnSite: Boolean(a.display_on_site),
    }));

    const activePlatforms = new Set(accounts.map((a) => a.platform));
    const posts = (
      db
        .prepare(`
        SELECT * FROM social_posts
        WHERE hidden = 0
          AND (scheduled_for IS NULL OR scheduled_for = '' OR datetime(scheduled_for) <= datetime('now'))
        ORDER BY pinned DESC, sort_order ASC, published_at DESC
      `)
        .all() as Array<Record<string, unknown>>
    )
      .map((p) => ({
        ...p,
        platform: String(p.platform || ''),
        pinned: Boolean(p.pinned),
        featured: Boolean(p.featured),
        hidden: Boolean(p.hidden),
      }))
      .filter((p) => activePlatforms.size === 0 || activePlatforms.has(p.platform));

    res.json({ accounts, posts });
  });

  app.get('/api/public/pages/:slug', (req, res) => {
    const page = db
      .prepare('SELECT * FROM pages WHERE slug = ? AND published = 1')
      .get(req.params.slug) as Record<string, unknown> | undefined;
    if (!page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    const sections = (
      db
        .prepare('SELECT * FROM page_sections WHERE page_id = ? AND visible = 1 ORDER BY sort_order ASC, id ASC')
        .all(page.id) as Array<Record<string, unknown>>
    ).map((s) => ({
      ...s,
      content: parseJsonSafe(s.content_json as string, {}),
      visible: Boolean(s.visible),
    }));
    res.json({ page, sections });
  });

  app.post('/api/public/contact', verifyCsrf, (req, res) => {
    if (!checkRateLimit(req, res)) return;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const inquiryType = typeof req.body?.inquiryType === 'string' ? req.body.inquiryType.trim() : 'General';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (name.length < 2 || !email.includes('@') || message.length < 5) {
      res.status(400).json({ error: 'Please provide your name, a valid email address, and a message.' });
      return;
    }

    db.prepare(
      'INSERT INTO contact_messages (name, email, inquiry_type, subject, message) VALUES (?, ?, ?, ?, ?)'
    ).run(name.slice(0, 120), email.slice(0, 180), inquiryType.slice(0, 80), subject.slice(0, 200), message.slice(0, 5000));

    logActivity('message', 'contact', `New inquiry from ${name}`);
    res.json({ ok: true });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // PROTECTED ADMIN ROUTES
  // ──────────────────────────────────────────────────────────────────────────
  app.use('/api/admin', requireAdmin, verifyCsrf);

  app.get('/api/admin/overview', (_req, res) => {
    const count = (sql: string) => (db.prepare(sql).get() as { c: number }).c;
    const settings = getAllSettingsMap();
    const general = (settings.general || {}) as { maintenanceMode?: boolean };

    const recentActivity = db
      .prepare('SELECT * FROM activity_log ORDER BY id DESC LIMIT 12')
      .all();

    res.json({
      stats: {
        totalProjects: count('SELECT COUNT(*) as c FROM projects'),
        publishedProjects: count("SELECT COUNT(*) as c FROM projects WHERE status = 'published'"),
        draftProjects: count("SELECT COUNT(*) as c FROM projects WHERE status != 'published'"),
        categoriesCount: count('SELECT COUNT(*) as c FROM project_categories'),
        artworkCount: count('SELECT COUNT(*) as c FROM artwork'),
        experienceCount: count('SELECT COUNT(*) as c FROM experience'),
        educationCount: count('SELECT COUNT(*) as c FROM education'),
        musicCount: count('SELECT COUNT(*) as c FROM music_releases'),
        socialPostsCount: count('SELECT COUNT(*) as c FROM social_posts'),
        unreadMessages: count("SELECT COUNT(*) as c FROM contact_messages WHERE status = 'new'"),
        pagesCount: count('SELECT COUNT(*) as c FROM pages'),
      },
      maintenanceMode: Boolean(general.maintenanceMode),
      recentActivity,
    });
  });

  // Settings
  app.get('/api/admin/settings', (_req, res) => {
    res.json({ settings: getAllSettingsMap() });
  });

  app.put('/api/admin/settings/:key', (req, res) => {
    const allowed = new Set(['general', 'logo', 'theme', 'home', 'about', 'contact', 'footer']);
    const key = req.params.key;
    if (!allowed.has(key)) {
      res.status(400).json({ error: 'Unknown settings section.' });
      return;
    }
    const payload = req.body && typeof req.body === 'object' ? { ...req.body } : {};

    if (key === 'theme' && typeof payload.customCss === 'string') {
      payload.customCss = sanitizeCustomCss(payload.customCss);
    }
    if (key === 'logo' && typeof payload.imageUrl === 'string') {
      payload.imageUrl = sanitizeUrl(payload.imageUrl);
    }
    if (key === 'general') {
      if (typeof payload.faviconUrl === 'string') payload.faviconUrl = sanitizeUrl(payload.faviconUrl);
      if (typeof payload.ogImage === 'string') payload.ogImage = sanitizeUrl(payload.ogImage);
    }
    if (key === 'home') {
      if (typeof payload.heroImageUrl === 'string') payload.heroImageUrl = sanitizeUrl(payload.heroImageUrl);
      if (typeof payload.ctaLink === 'string') payload.ctaLink = sanitizeUrl(payload.ctaLink);
      if (typeof payload.secondaryCtaLink === 'string') payload.secondaryCtaLink = sanitizeUrl(payload.secondaryCtaLink);
    }
    if (key === 'about' && typeof payload.portraitUrl === 'string') {
      payload.portraitUrl = sanitizeUrl(payload.portraitUrl);
    }

    db.prepare(`
      INSERT INTO site_settings (key, value_json, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
    `).run(key, JSON.stringify(payload));

    logActivity('update', 'settings', `Updated ${key} configuration`);
    res.json({ ok: true, settings: getAllSettingsMap() });
  });

  // Navigation
  app.get('/api/admin/navigation', (_req, res) => {
    const items = db.prepare('SELECT * FROM navigation_items ORDER BY sort_order ASC, id ASC').all();
    res.json({ items });
  });

  app.post('/api/admin/navigation', (req, res) => {
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const destination = sanitizeUrl(req.body?.destination, true);
    if (!label || !destination) {
      res.status(400).json({ error: 'Label and valid destination URL/path are required.' });
      return;
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM navigation_items').get() as { m: number }).m;
    const info = db
      .prepare('INSERT INTO navigation_items (label, destination, is_external, visible, sort_order, open_in_new_tab) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        label,
        destination,
        req.body?.isExternal ? 1 : 0,
        req.body?.visible === false ? 0 : 1,
        maxOrder + 1,
        req.body?.openInNewTab ? 1 : 0
      );
    logActivity('create', 'navigation', `Added navigation item "${label}"`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/navigation/:id', (req, res) => {
    const id = Number(req.params.id);
    const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
    const destination = sanitizeUrl(req.body?.destination, true);
    if (!label || !destination) {
      res.status(400).json({ error: 'Label and valid destination are required.' });
      return;
    }
    db.prepare(
      'UPDATE navigation_items SET label = ?, destination = ?, is_external = ?, visible = ?, open_in_new_tab = ? WHERE id = ?'
    ).run(
      label,
      destination,
      req.body?.isExternal ? 1 : 0,
      req.body?.visible ? 1 : 0,
      req.body?.openInNewTab ? 1 : 0,
      id
    );
    logActivity('update', 'navigation', `Updated navigation item "${label}"`);
    res.json({ ok: true });
  });

  app.post('/api/admin/navigation/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE navigation_items SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => {
      list.forEach((id, idx) => stmt.run(idx + 1, id));
    });
    tx(ids);
    logActivity('reorder', 'navigation', 'Reordered navigation items');
    res.json({ ok: true });
  });

  app.delete('/api/admin/navigation/:id', (req, res) => {
    db.prepare('DELETE FROM navigation_items WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'navigation', 'Removed navigation item');
    res.json({ ok: true });
  });

  // Custom Pages & Sections
  app.get('/api/admin/pages', (_req, res) => {
    const pages = db.prepare('SELECT * FROM pages ORDER BY sort_order ASC, id ASC').all() as Array<Record<string, unknown>>;
    const secStmt = db.prepare('SELECT * FROM page_sections WHERE page_id = ? ORDER BY sort_order ASC, id ASC');
    const hydrated = pages.map((p) => ({
      ...p,
      published: Boolean(p.published),
      sections: (secStmt.all(p.id) as Array<Record<string, unknown>>).map((s) => ({
        ...s,
        visible: Boolean(s.visible),
        content: parseJsonSafe(s.content_json as string, {}),
      })),
    }));
    res.json({ pages: hydrated });
  });

  app.post('/api/admin/pages', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Page title is required.' });
      return;
    }
    const slug = uniquePageSlug(req.body?.slug || title);
    const info = db
      .prepare(
        'INSERT INTO pages (slug, title, description, hero_heading, hero_subheading, published) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        slug,
        title,
        String(req.body?.description || ''),
        String(req.body?.heroHeading || title),
        String(req.body?.heroSubheading || ''),
        req.body?.published === false ? 0 : 1
      );
    logActivity('create', 'page', `Created custom page "${title}"`);
    res.json({ id: info.lastInsertRowid, slug });
  });

  app.put('/api/admin/pages/:id', (req, res) => {
    const id = Number(req.params.id);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Page title is required.' });
      return;
    }
    const slug = uniquePageSlug(req.body?.slug || title, id);
    db.prepare(
      "UPDATE pages SET slug = ?, title = ?, description = ?, hero_heading = ?, hero_subheading = ?, published = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(
      slug,
      title,
      String(req.body?.description || ''),
      String(req.body?.heroHeading || title),
      String(req.body?.heroSubheading || ''),
      req.body?.published ? 1 : 0,
      id
    );
    logActivity('update', 'page', `Updated custom page "${title}"`);
    res.json({ ok: true, slug });
  });

  app.delete('/api/admin/pages/:id', (req, res) => {
    db.prepare('DELETE FROM pages WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'page', 'Deleted custom page');
    res.json({ ok: true });
  });

  app.post('/api/admin/pages/:pageId/sections', (req, res) => {
    const pageId = Number(req.params.pageId);
    const title = String(req.body?.title || 'New Section');
    const sectionType = String(req.body?.sectionType || 'rich_text');
    const content = req.body?.content || {};
    if (typeof content.body === 'string') {
      content.body = sanitizeRichText(content.body);
    }
    if (typeof content.imageUrl === 'string') {
      content.imageUrl = sanitizeUrl(content.imageUrl);
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM page_sections WHERE page_id = ?').get(pageId) as { m: number }).m;
    const info = db
      .prepare(
        'INSERT INTO page_sections (page_id, section_type, title, content_json, visible, sort_order, layout_variant) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        pageId,
        sectionType,
        title,
        JSON.stringify(content),
        req.body?.visible === false ? 0 : 1,
        maxOrder + 1,
        String(req.body?.layoutVariant || 'standard')
      );
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/sections/:id', (req, res) => {
    const id = Number(req.params.id);
    const content = req.body?.content || {};
    if (typeof content.body === 'string') {
      content.body = sanitizeRichText(content.body);
    }
    if (typeof content.imageUrl === 'string') {
      content.imageUrl = sanitizeUrl(content.imageUrl);
    }
    db.prepare(
      'UPDATE page_sections SET section_type = ?, title = ?, content_json = ?, visible = ?, layout_variant = ? WHERE id = ?'
    ).run(
      String(req.body?.sectionType || 'rich_text'),
      String(req.body?.title || ''),
      JSON.stringify(content),
      req.body?.visible ? 1 : 0,
      String(req.body?.layoutVariant || 'standard'),
      id
    );
    res.json({ ok: true });
  });

  app.delete('/api/admin/sections/:id', (req, res) => {
    db.prepare('DELETE FROM page_sections WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/admin/pages/:pageId/sections/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE page_sections SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => {
      list.forEach((id, idx) => stmt.run(idx + 1, id));
    });
    tx(ids);
    res.json({ ok: true });
  });

  // Categories
  app.get('/api/admin/categories', (_req, res) => {
    const categories = db
      .prepare(`
        SELECT c.*, (SELECT COUNT(*) FROM project_category_map m WHERE m.category_id = c.id) as project_count
        FROM project_categories c
        ORDER BY c.sort_order ASC, c.name ASC
      `)
      .all();
    res.json({ categories });
  });

  app.post('/api/admin/categories', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = slugify(req.body?.slug || name);
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM project_categories').get() as { m: number }).m;
    try {
      const info = db
        .prepare('INSERT INTO project_categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)')
        .run(name, slug, String(req.body?.description || ''), maxOrder + 1);
      logActivity('create', 'category', `Created category "${name}"`);
      res.json({ id: info.lastInsertRowid, name, slug });
    } catch {
      res.status(409).json({ error: 'A category with that name already exists.' });
    }
  });

  app.put('/api/admin/categories/:id', (req, res) => {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = slugify(req.body?.slug || name);
    try {
      db.prepare('UPDATE project_categories SET name = ?, slug = ?, description = ? WHERE id = ?')
        .run(name, slug, String(req.body?.description || ''), id);
      res.json({ ok: true });
    } catch {
      res.status(409).json({ error: 'Another category already uses that name or slug.' });
    }
  });

  app.delete('/api/admin/categories/:id', (req, res) => {
    db.prepare('DELETE FROM project_categories WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'category', 'Removed project category');
    res.json({ ok: true });
  });

  // Projects
  app.get('/api/admin/projects', (_req, res) => {
    const rows = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC, id DESC').all() as ProjectRow[];
    res.json({ projects: hydrateProjects(rows) });
  });

  app.post('/api/admin/projects', (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Project title is required.' });
      return;
    }
    const slug = uniqueProjectSlug(req.body?.slug || title);
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM projects').get() as { m: number }).m;
    const tools = Array.isArray(req.body?.tools) ? req.body.tools.map(String) : [];
    const categoryIds = Array.isArray(req.body?.categoryIds) ? req.body.categoryIds.map(Number) : [];
    const mediaList = Array.isArray(req.body?.media) ? req.body.media : [];

    const tx = db.transaction(() => {
      const info = db
        .prepare(`
          INSERT INTO projects (
            title, slug, summary, description_html, thumbnail_url, video_url,
            tools_json, project_date, external_url, repo_url, client, role,
            status, featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          title,
          slug,
          String(req.body?.summary || ''),
          sanitizeRichText(String(req.body?.descriptionHtml || '')),
          sanitizeUrl(req.body?.thumbnailUrl),
          sanitizeUrl(req.body?.videoUrl),
          JSON.stringify(tools),
          String(req.body?.projectDate || new Date().toISOString().slice(0, 7)),
          sanitizeUrl(req.body?.externalUrl),
          sanitizeUrl(req.body?.repoUrl),
          String(req.body?.client || ''),
          String(req.body?.role || ''),
          req.body?.status === 'draft' ? 'draft' : 'published',
          req.body?.featured ? 1 : 0,
          maxOrder + 1
        );

      const projectId = Number(info.lastInsertRowid);
      const mapStmt = db.prepare('INSERT OR IGNORE INTO project_category_map (project_id, category_id) VALUES (?, ?)');
      for (const cid of categoryIds) {
        if (Number.isFinite(cid)) mapStmt.run(projectId, cid);
      }

      const mediaStmt = db.prepare(
        'INSERT INTO project_media (project_id, media_type, url, caption, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      mediaList.forEach((m: { mediaType?: string; url?: string; caption?: string }, idx: number) => {
        const cleanUrl = sanitizeUrl(m.url);
        if (cleanUrl) {
          mediaStmt.run(projectId, m.mediaType === 'video' ? 'video' : 'image', cleanUrl, String(m.caption || ''), idx + 1);
        }
      });

      return projectId;
    });

    const projectId = tx();
    logActivity('create', 'project', `Created project "${title}"`);
    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as ProjectRow;
    res.json({ project: hydrateProjects([created])[0] });
  });

  app.put('/api/admin/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      res.status(400).json({ error: 'Project title is required.' });
      return;
    }
    const slug = uniqueProjectSlug(req.body?.slug || title, id);
    const tools = Array.isArray(req.body?.tools) ? req.body.tools.map(String) : [];
    const categoryIds = Array.isArray(req.body?.categoryIds) ? req.body.categoryIds.map(Number) : [];
    const mediaList = Array.isArray(req.body?.media) ? req.body.media : [];

    const tx = db.transaction(() => {
      db.prepare(`
        UPDATE projects SET
          title = ?, slug = ?, summary = ?, description_html = ?, thumbnail_url = ?, video_url = ?,
          tools_json = ?, project_date = ?, external_url = ?, repo_url = ?, client = ?, role = ?,
          status = ?, featured = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        title,
        slug,
        String(req.body?.summary || ''),
        sanitizeRichText(String(req.body?.descriptionHtml || '')),
        sanitizeUrl(req.body?.thumbnailUrl),
        sanitizeUrl(req.body?.videoUrl),
        JSON.stringify(tools),
        String(req.body?.projectDate || ''),
        sanitizeUrl(req.body?.externalUrl),
        sanitizeUrl(req.body?.repoUrl),
        String(req.body?.client || ''),
        String(req.body?.role || ''),
        req.body?.status === 'draft' ? 'draft' : 'published',
        req.body?.featured ? 1 : 0,
        id
      );

      db.prepare('DELETE FROM project_category_map WHERE project_id = ?').run(id);
      const mapStmt = db.prepare('INSERT OR IGNORE INTO project_category_map (project_id, category_id) VALUES (?, ?)');
      for (const cid of categoryIds) {
        if (Number.isFinite(cid)) mapStmt.run(id, cid);
      }

      db.prepare('DELETE FROM project_media WHERE project_id = ?').run(id);
      const mediaStmt = db.prepare(
        'INSERT INTO project_media (project_id, media_type, url, caption, sort_order) VALUES (?, ?, ?, ?, ?)'
      );
      mediaList.forEach((m: { mediaType?: string; url?: string; caption?: string }, idx: number) => {
        const cleanUrl = sanitizeUrl(m.url);
        if (cleanUrl) {
          mediaStmt.run(id, m.mediaType === 'video' ? 'video' : 'image', cleanUrl, String(m.caption || ''), idx + 1);
        }
      });
    });

    tx();
    logActivity('update', 'project', `Updated project "${title}"`);
    const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow;
    res.json({ project: hydrateProjects([updated])[0] });
  });

  app.post('/api/admin/projects/:id/duplicate', (req, res) => {
    const id = Number(req.params.id);
    const source = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as ProjectRow | undefined;
    if (!source) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const copyTitle = `${source.title} (Copy)`;
    const copySlug = uniqueProjectSlug(copyTitle);
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM projects').get() as { m: number }).m;

    const tx = db.transaction(() => {
      const info = db
        .prepare(`
          INSERT INTO projects (
            title, slug, summary, description_html, thumbnail_url, video_url,
            tools_json, project_date, external_url, repo_url, client, role,
            status, featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 0, ?)
        `)
        .run(
          copyTitle,
          copySlug,
          source.summary,
          source.description_html,
          source.thumbnail_url,
          source.video_url,
          source.tools_json,
          source.project_date,
          source.external_url,
          source.repo_url,
          source.client,
          source.role,
          maxOrder + 1
        );
      const newId = Number(info.lastInsertRowid);
      const cats = db.prepare('SELECT category_id FROM project_category_map WHERE project_id = ?').all(id) as Array<{ category_id: number }>;
      const mapStmt = db.prepare('INSERT INTO project_category_map (project_id, category_id) VALUES (?, ?)');
      for (const c of cats) mapStmt.run(newId, c.category_id);

      const media = db.prepare('SELECT media_type, url, caption, sort_order FROM project_media WHERE project_id = ?').all(id) as Array<{
        media_type: string;
        url: string;
        caption: string;
        sort_order: number;
      }>;
      const mStmt = db.prepare('INSERT INTO project_media (project_id, media_type, url, caption, sort_order) VALUES (?, ?, ?, ?, ?)');
      for (const m of media) mStmt.run(newId, m.media_type, m.url, m.caption, m.sort_order);
      return newId;
    });

    const newId = tx();
    logActivity('duplicate', 'project', `Duplicated project "${source.title}"`);
    const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(newId) as ProjectRow;
    res.json({ project: hydrateProjects([created])[0] });
  });

  app.post('/api/admin/projects/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE projects SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => {
      list.forEach((id, idx) => stmt.run(idx + 1, id));
    });
    tx(ids);
    res.json({ ok: true });
  });

  app.delete('/api/admin/projects/:id', (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT title FROM projects WHERE id = ?').get(id) as { title: string } | undefined;
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    if (existing) logActivity('delete', 'project', `Deleted project "${existing.title}"`);
    res.json({ ok: true });
  });

  // Experience
  app.get('/api/admin/experience', (_req, res) => {
    const experience = (
      db.prepare('SELECT * FROM experience ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((e) => ({
      ...e,
      isCurrent: Boolean(e.is_current),
      skills: parseJsonSafe<string[]>(e.skills_json as string, []),
    }));
    res.json({ experience });
  });

  app.post('/api/admin/experience', (req, res) => {
    const organization = String(req.body?.organization || '').trim();
    const position = String(req.body?.position || '').trim();
    if (!organization || !position) {
      res.status(400).json({ error: 'Organization and position are required.' });
      return;
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM experience').get() as { m: number }).m;
    const skills = Array.isArray(req.body?.skills) ? req.body.skills.map(String) : [];
    const info = db
      .prepare(
        'INSERT INTO experience (organization, position, description, start_date, end_date, is_current, skills_json, image_url, external_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        organization,
        position,
        String(req.body?.description || ''),
        String(req.body?.startDate || ''),
        String(req.body?.endDate || ''),
        req.body?.isCurrent ? 1 : 0,
        JSON.stringify(skills),
        sanitizeUrl(req.body?.imageUrl),
        sanitizeUrl(req.body?.externalUrl),
        maxOrder + 1
      );
    logActivity('create', 'experience', `Added experience "${position} at ${organization}"`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/experience/:id', (req, res) => {
    const id = Number(req.params.id);
    const organization = String(req.body?.organization || '').trim();
    const position = String(req.body?.position || '').trim();
    if (!organization || !position) {
      res.status(400).json({ error: 'Organization and position are required.' });
      return;
    }
    const skills = Array.isArray(req.body?.skills) ? req.body.skills.map(String) : [];
    db.prepare(
      'UPDATE experience SET organization = ?, position = ?, description = ?, start_date = ?, end_date = ?, is_current = ?, skills_json = ?, image_url = ?, external_url = ? WHERE id = ?'
    ).run(
      organization,
      position,
      String(req.body?.description || ''),
      String(req.body?.startDate || ''),
      String(req.body?.endDate || ''),
      req.body?.isCurrent ? 1 : 0,
      JSON.stringify(skills),
      sanitizeUrl(req.body?.imageUrl),
      sanitizeUrl(req.body?.externalUrl),
      id
    );
    logActivity('update', 'experience', `Updated experience "${position}"`);
    res.json({ ok: true });
  });

  app.post('/api/admin/experience/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE experience SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => list.forEach((id, idx) => stmt.run(idx + 1, id)));
    tx(ids);
    res.json({ ok: true });
  });

  app.delete('/api/admin/experience/:id', (req, res) => {
    db.prepare('DELETE FROM experience WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'experience', 'Deleted experience entry');
    res.json({ ok: true });
  });

  // Education
  app.get('/api/admin/education', (_req, res) => {
    const education = (
      db.prepare('SELECT * FROM education ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((e) => ({
      ...e,
      achievements: parseJsonSafe<string[]>(e.achievements_json as string, []),
    }));
    res.json({ education });
  });

  app.post('/api/admin/education', (req, res) => {
    const institution = String(req.body?.institution || '').trim();
    const degree = String(req.body?.degree || '').trim();
    if (!institution || !degree) {
      res.status(400).json({ error: 'Institution and degree are required.' });
      return;
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM education').get() as { m: number }).m;
    const achievements = Array.isArray(req.body?.achievements) ? req.body.achievements.map(String) : [];
    const info = db
      .prepare(
        'INSERT INTO education (institution, degree, field, start_date, end_date, description, achievements_json, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        institution,
        degree,
        String(req.body?.field || ''),
        String(req.body?.startDate || ''),
        String(req.body?.endDate || ''),
        String(req.body?.description || ''),
        JSON.stringify(achievements),
        maxOrder + 1
      );
    logActivity('create', 'education', `Added education "${institution}"`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/education/:id', (req, res) => {
    const id = Number(req.params.id);
    const institution = String(req.body?.institution || '').trim();
    const degree = String(req.body?.degree || '').trim();
    if (!institution || !degree) {
      res.status(400).json({ error: 'Institution and degree are required.' });
      return;
    }
    const achievements = Array.isArray(req.body?.achievements) ? req.body.achievements.map(String) : [];
    db.prepare(
      'UPDATE education SET institution = ?, degree = ?, field = ?, start_date = ?, end_date = ?, description = ?, achievements_json = ? WHERE id = ?'
    ).run(
      institution,
      degree,
      String(req.body?.field || ''),
      String(req.body?.startDate || ''),
      String(req.body?.endDate || ''),
      String(req.body?.description || ''),
      JSON.stringify(achievements),
      id
    );
    logActivity('update', 'education', `Updated education "${institution}"`);
    res.json({ ok: true });
  });

  app.delete('/api/admin/education/:id', (req, res) => {
    db.prepare('DELETE FROM education WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Artwork
  app.get('/api/admin/artwork', (_req, res) => {
    const artwork = (
      db.prepare('SELECT * FROM artwork ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((a) => ({
      ...a,
      processImages: parseJsonSafe<string[]>(a.process_images_json as string, []),
      featured: Boolean(a.featured),
    }));
    res.json({ artwork });
  });

  app.post('/api/admin/artwork', (req, res) => {
    const title = String(req.body?.title || '').trim();
    const imageUrl = sanitizeUrl(req.body?.imageUrl);
    if (!title || !imageUrl) {
      res.status(400).json({ error: 'Artwork title and image URL are required.' });
      return;
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM artwork').get() as { m: number }).m;
    const processImages = Array.isArray(req.body?.processImages)
      ? req.body.processImages.map((u: string) => sanitizeUrl(u)).filter(Boolean)
      : [];
    const info = db
      .prepare(
        'INSERT INTO artwork (title, collection, medium, dimensions, year, image_url, process_images_json, caption, featured, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        title,
        String(req.body?.collection || 'General'),
        String(req.body?.medium || ''),
        String(req.body?.dimensions || ''),
        String(req.body?.year || ''),
        imageUrl,
        JSON.stringify(processImages),
        String(req.body?.caption || ''),
        req.body?.featured ? 1 : 0,
        maxOrder + 1
      );
    logActivity('create', 'artwork', `Archived artwork "${title}"`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/artwork/:id', (req, res) => {
    const id = Number(req.params.id);
    const title = String(req.body?.title || '').trim();
    const imageUrl = sanitizeUrl(req.body?.imageUrl);
    if (!title || !imageUrl) {
      res.status(400).json({ error: 'Artwork title and image URL are required.' });
      return;
    }
    const processImages = Array.isArray(req.body?.processImages)
      ? req.body.processImages.map((u: string) => sanitizeUrl(u)).filter(Boolean)
      : [];
    db.prepare(
      'UPDATE artwork SET title = ?, collection = ?, medium = ?, dimensions = ?, year = ?, image_url = ?, process_images_json = ?, caption = ?, featured = ? WHERE id = ?'
    ).run(
      title,
      String(req.body?.collection || 'General'),
      String(req.body?.medium || ''),
      String(req.body?.dimensions || ''),
      String(req.body?.year || ''),
      imageUrl,
      JSON.stringify(processImages),
      String(req.body?.caption || ''),
      req.body?.featured ? 1 : 0,
      id
    );
    logActivity('update', 'artwork', `Updated artwork "${title}"`);
    res.json({ ok: true });
  });

  app.post('/api/admin/artwork/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE artwork SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => list.forEach((id, idx) => stmt.run(idx + 1, id)));
    tx(ids);
    res.json({ ok: true });
  });

  app.delete('/api/admin/artwork/:id', (req, res) => {
    db.prepare('DELETE FROM artwork WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'artwork', 'Removed artwork entry');
    res.json({ ok: true });
  });

  // Music Releases
  app.get('/api/admin/music', (_req, res) => {
    const releases = (
      db.prepare('SELECT * FROM music_releases ORDER BY sort_order ASC, id DESC').all() as Array<Record<string, unknown>>
    ).map((m) => ({
      ...m,
      tracks: parseJsonSafe(m.tracks_json as string, []),
      featured: Boolean(m.featured),
    }));
    res.json({ releases });
  });

  app.post('/api/admin/music', (req, res) => {
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Release title is required.' });
      return;
    }
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM music_releases').get() as { m: number }).m;
    const tracks = Array.isArray(req.body?.tracks) ? req.body.tracks : [];
    const scStyle = req.body?.soundcloudStyle === 'visual' ? 'visual' : 'classic';
    const info = db
      .prepare(`
        INSERT INTO music_releases (
          title, artist_name, release_type, release_date, cover_url, audio_url,
          soundcloud_url, soundcloud_embed_url, soundcloud_style, spotify_url, youtube_url, description, tracks_json, featured, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        title,
        String(req.body?.artistName || 'Saran K'),
        String(req.body?.releaseType || 'Single'),
        String(req.body?.releaseDate || ''),
        sanitizeUrl(req.body?.coverUrl),
        sanitizeUrl(req.body?.audioUrl),
        sanitizeUrl(req.body?.soundcloudUrl),
        extractSoundCloudUrl(req.body?.soundcloudEmbedUrl),
        scStyle,
        sanitizeUrl(req.body?.spotifyUrl),
        sanitizeUrl(req.body?.youtubeUrl),
        String(req.body?.description || ''),
        JSON.stringify(tracks),
        req.body?.featured ? 1 : 0,
        maxOrder + 1
      );
    logActivity('create', 'music', `Published music release "${title}"`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/music/:id', (req, res) => {
    const id = Number(req.params.id);
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Release title is required.' });
      return;
    }
    const tracks = Array.isArray(req.body?.tracks) ? req.body.tracks : [];
    const scStyle = req.body?.soundcloudStyle === 'visual' ? 'visual' : 'classic';
    db.prepare(`
      UPDATE music_releases SET
        title = ?, artist_name = ?, release_type = ?, release_date = ?, cover_url = ?, audio_url = ?,
        soundcloud_url = ?, soundcloud_embed_url = ?, soundcloud_style = ?, spotify_url = ?, youtube_url = ?, description = ?, tracks_json = ?, featured = ?
      WHERE id = ?
    `).run(
      title,
      String(req.body?.artistName || 'Saran K'),
      String(req.body?.releaseType || 'Single'),
      String(req.body?.releaseDate || ''),
      sanitizeUrl(req.body?.coverUrl),
      sanitizeUrl(req.body?.audioUrl),
      sanitizeUrl(req.body?.soundcloudUrl),
      extractSoundCloudUrl(req.body?.soundcloudEmbedUrl),
      scStyle,
      sanitizeUrl(req.body?.spotifyUrl),
      sanitizeUrl(req.body?.youtubeUrl),
      String(req.body?.description || ''),
      JSON.stringify(tracks),
      req.body?.featured ? 1 : 0,
      id
    );
    logActivity('update', 'music', `Updated music release "${title}"`);
    res.json({ ok: true });
  });

  app.delete('/api/admin/music/:id', (req, res) => {
    db.prepare('DELETE FROM music_releases WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'music', 'Deleted music release');
    res.json({ ok: true });
  });

  // Social Accounts & Posts
  app.get('/api/admin/social/accounts', (_req, res) => {
    const accounts = (
      db.prepare('SELECT * FROM social_accounts ORDER BY id ASC').all() as Array<Record<string, unknown>>
    ).map((a) => ({
      ...a,
      connected: Boolean(a.connected),
      displayOnSite: Boolean(a.display_on_site),
    }));
    res.json({ accounts });
  });

  app.put('/api/admin/social/accounts/:id', (req, res) => {
    const id = Number(req.params.id);
    db.prepare(
      'UPDATE social_accounts SET handle = ?, profile_url = ?, connected = ?, display_on_site = ?, api_mode = ?, notes = ? WHERE id = ?'
    ).run(
      String(req.body?.handle || ''),
      sanitizeUrl(req.body?.profileUrl),
      req.body?.connected ? 1 : 0,
      req.body?.displayOnSite ? 1 : 0,
      String(req.body?.apiMode || 'official_embed'),
      String(req.body?.notes || ''),
      id
    );
    logActivity('update', 'social', 'Updated social account settings');
    res.json({ ok: true });
  });

  app.post('/api/admin/social/accounts/:id/refresh', (req, res) => {
    const id = Number(req.params.id);
    db.prepare("UPDATE social_accounts SET last_synced_at = datetime('now') WHERE id = ?").run(id);
    logActivity('sync', 'social', 'Refreshed social platform connection timestamp');
    res.json({ ok: true, lastSyncedAt: new Date().toISOString() });
  });

  app.get('/api/admin/social/posts', (_req, res) => {
    const posts = (
      db
        .prepare('SELECT * FROM social_posts ORDER BY pinned DESC, sort_order ASC, published_at DESC')
        .all() as Array<Record<string, unknown>>
    ).map((p) => ({
      ...p,
      pinned: Boolean(p.pinned),
      featured: Boolean(p.featured),
      hidden: Boolean(p.hidden),
    }));
    res.json({ posts });
  });

  app.post('/api/admin/social/posts', (req, res) => {
    const platform = String(req.body?.platform || 'Instagram');
    const sourceType = ['api_synced', 'official_embed', 'manual'].includes(req.body?.sourceType)
      ? req.body.sourceType
      : 'manual';
    const maxOrder = (db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM social_posts').get() as { m: number }).m;
    const info = db
      .prepare(`
        INSERT INTO social_posts (
          platform, source_type, post_url, embed_url, thumbnail_url, caption,
          author_handle, published_at, scheduled_for, pinned, featured, hidden, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        platform,
        sourceType,
        sanitizeUrl(req.body?.postUrl),
        sanitizeUrl(req.body?.embedUrl),
        sanitizeUrl(req.body?.thumbnailUrl),
        String(req.body?.caption || ''),
        String(req.body?.authorHandle || '@sarank'),
        String(req.body?.publishedAt || new Date().toISOString()),
        req.body?.scheduledFor ? String(req.body.scheduledFor) : null,
        req.body?.pinned ? 1 : 0,
        req.body?.featured ? 1 : 0,
        req.body?.hidden ? 1 : 0,
        maxOrder + 1
      );
    logActivity('create', 'social', `Added ${platform} post (${sourceType})`);
    res.json({ id: info.lastInsertRowid });
  });

  app.put('/api/admin/social/posts/:id', (req, res) => {
    const id = Number(req.params.id);
    const sourceType = ['api_synced', 'official_embed', 'manual'].includes(req.body?.sourceType)
      ? req.body.sourceType
      : 'manual';
    db.prepare(`
      UPDATE social_posts SET
        platform = ?, source_type = ?, post_url = ?, embed_url = ?, thumbnail_url = ?,
        caption = ?, author_handle = ?, published_at = ?, scheduled_for = ?,
        pinned = ?, featured = ?, hidden = ?
      WHERE id = ?
    `).run(
      String(req.body?.platform || 'Instagram'),
      sourceType,
      sanitizeUrl(req.body?.postUrl),
      sanitizeUrl(req.body?.embedUrl),
      sanitizeUrl(req.body?.thumbnailUrl),
      String(req.body?.caption || ''),
      String(req.body?.authorHandle || '@sarank'),
      String(req.body?.publishedAt || new Date().toISOString()),
      req.body?.scheduledFor ? String(req.body.scheduledFor) : null,
      req.body?.pinned ? 1 : 0,
      req.body?.featured ? 1 : 0,
      req.body?.hidden ? 1 : 0,
      id
    );
    logActivity('update', 'social', 'Updated social post');
    res.json({ ok: true });
  });

  app.post('/api/admin/social/posts/reorder', (req, res) => {
    const ids = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
    const stmt = db.prepare('UPDATE social_posts SET sort_order = ? WHERE id = ?');
    const tx = db.transaction((list: number[]) => list.forEach((id, idx) => stmt.run(idx + 1, id)));
    tx(ids);
    res.json({ ok: true });
  });

  app.delete('/api/admin/social/posts/:id', (req, res) => {
    db.prepare('DELETE FROM social_posts WHERE id = ?').run(Number(req.params.id));
    logActivity('delete', 'social', 'Deleted social post');
    res.json({ ok: true });
  });

  // Contact Messages
  app.get('/api/admin/messages', (_req, res) => {
    const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all();
    res.json({ messages });
  });

  app.patch('/api/admin/messages/:id', (req, res) => {
    const status = ['new', 'read', 'archived'].includes(req.body?.status) ? req.body.status : 'read';
    db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, Number(req.params.id));
    res.json({ ok: true });
  });

  app.delete('/api/admin/messages/:id', (req, res) => {
    db.prepare('DELETE FROM contact_messages WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Media Assets
  app.get('/api/admin/media', (_req, res) => {
    const assets = db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all();
    res.json({ assets });
  });

  app.post('/api/admin/media', (req, res) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file provided.' });
        return;
      }
      const url = `/uploads/${req.file.filename}`;
      const info = db
        .prepare(
          'INSERT INTO media_assets (filename, original_name, mime_type, size_bytes, url) VALUES (?, ?, ?, ?, ?)'
        )
        .run(req.file.filename, req.file.originalname, req.file.mimetype, req.file.size, url);
      logActivity('upload', 'media', `Uploaded ${req.file.originalname}`);
      res.json({
        asset: {
          id: info.lastInsertRowid,
          filename: req.file.filename,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          url,
        },
      });
    });
  });

  app.delete('/api/admin/media/:id', (req, res) => {
    const id = Number(req.params.id);
    const asset = db.prepare('SELECT filename FROM media_assets WHERE id = ?').get(id) as { filename: string } | undefined;
    if (asset) {
      const target = path.resolve(UPLOADS_DIR, path.basename(asset.filename));
      if (target.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
      db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
    }
    res.json({ ok: true });
  });

  // Database Backup Export
  app.get('/api/admin/backup', (_req, res) => {
    const dump = {
      exportedAt: new Date().toISOString(),
      settings: getAllSettingsMap(),
      navigationItems: db.prepare('SELECT * FROM navigation_items ORDER BY sort_order ASC').all(),
      pages: db.prepare('SELECT * FROM pages ORDER BY sort_order ASC').all(),
      pageSections: db.prepare('SELECT * FROM page_sections ORDER BY sort_order ASC').all(),
      projectCategories: db.prepare('SELECT * FROM project_categories ORDER BY sort_order ASC').all(),
      projects: db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all(),
      projectCategoryMap: db.prepare('SELECT * FROM project_category_map').all(),
      projectMedia: db.prepare('SELECT * FROM project_media ORDER BY sort_order ASC').all(),
      experience: db.prepare('SELECT * FROM experience ORDER BY sort_order ASC').all(),
      education: db.prepare('SELECT * FROM education ORDER BY sort_order ASC').all(),
      artwork: db.prepare('SELECT * FROM artwork ORDER BY sort_order ASC').all(),
      musicReleases: db.prepare('SELECT * FROM music_releases ORDER BY sort_order ASC').all(),
      socialAccounts: db.prepare('SELECT * FROM social_accounts').all(),
      socialPosts: db.prepare('SELECT * FROM social_posts ORDER BY sort_order ASC').all(),
      contactMessages: db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all(),
      mediaAssets: db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all(),
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="saran-k-portfolio-backup-${dateStamp}.json"`);
    res.send(JSON.stringify(dump, null, 2));
  });
}
