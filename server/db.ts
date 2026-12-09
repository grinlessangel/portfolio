import fs from 'fs';
import os from 'os';
import path from 'path';
import type { Database as SqlJsDatabase, InitSqlJsStatic, SqlValue } from 'sql.js';
import initSqlJsRaw from 'sql.js/dist/sql-wasm-inline.js';

export const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

function resolveRuntimeDir(): string {
  if (IS_VERCEL) {
    return path.join(os.tmpdir(), 'saran-k-portfolio');
  }
  try {
    fs.accessSync(process.cwd(), fs.constants.W_OK);
    return process.cwd();
  } catch {
    return path.join(os.tmpdir(), 'saran-k-portfolio');
  }
}

const BASE_RUNTIME_DIR = resolveRuntimeDir();

export const DATA_DIR = path.resolve(BASE_RUNTIME_DIR, 'data');
export const UPLOADS_DIR = path.resolve(BASE_RUNTIME_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'saran_portfolio.db');

function ensureRuntimeDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

let rawDb: SqlJsDatabase | null = null;
let initPromise: Promise<void> | null = null;
let txDepth = 0;
let isInitializing = false;

function requireRawDb(): SqlJsDatabase {
  if (!rawDb) {
    throw new Error('Database has not been initialized. Call await initDatabase() first.');
  }
  return rawDb;
}

function normalizeParam(value: unknown): SqlValue {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'bigint') return Number(value);
  if (typeof value === 'number' || typeof value === 'string' || value instanceof Uint8Array) {
    return value;
  }
  return String(value);
}

function normalizeParams(args: unknown[]): SqlValue[] {
  if (args.length === 0) return [];
  const flat = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
  return flat.map(normalizeParam);
}

function persistDatabase(): void {
  if (!rawDb || isInitializing) return;
  ensureRuntimeDirs();
  const data = rawDb.export();
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, Buffer.from(data));
  fs.renameSync(tmpPath, DB_PATH);
}

export interface RunResult {
  changes: number;
  lastInsertRowid: number;
}

export interface CompatStatement {
  run: (...params: unknown[]) => RunResult;
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
}

export const db = {
  pragma(statement: string): unknown {
    const trimmed = statement.trim();
    if (/^journal_mode\b/i.test(trimmed)) {
      return 'delete';
    }
    if (/^table_info\(/i.test(trimmed)) {
      return db.prepare(`PRAGMA ${trimmed}`).all();
    }
    requireRawDb().run(`PRAGMA ${trimmed}`);
    return undefined;
  },

  exec(sql: string): void {
    requireRawDb().exec(sql);
    if (txDepth === 0) {
      persistDatabase();
    }
  },

  prepare(sql: string): CompatStatement {
    return {
      run: (...params: unknown[]): RunResult => {
        const database = requireRawDb();
        const bound = normalizeParams(params);
        const stmt = database.prepare(sql);
        try {
          if (bound.length > 0) {
            stmt.bind(bound);
          }
          stmt.step();
        } finally {
          stmt.free();
        }
        const changes = database.getRowsModified();
        const rowIdRes = database.exec('SELECT last_insert_rowid()');
        const lastInsertRowid = Number(rowIdRes[0]?.values?.[0]?.[0] ?? 0);
        if (txDepth === 0) {
          persistDatabase();
        }
        return { changes, lastInsertRowid };
      },

      get: (...params: unknown[]): unknown => {
        const database = requireRawDb();
        const bound = normalizeParams(params);
        const stmt = database.prepare(sql);
        try {
          if (bound.length > 0) {
            stmt.bind(bound);
          }
          if (!stmt.step()) return undefined;
          return stmt.getAsObject();
        } finally {
          stmt.free();
        }
      },

      all: (...params: unknown[]): unknown[] => {
        const database = requireRawDb();
        const bound = normalizeParams(params);
        const stmt = database.prepare(sql);
        const rows: unknown[] = [];
        try {
          if (bound.length > 0) {
            stmt.bind(bound);
          }
          while (stmt.step()) {
            rows.push(stmt.getAsObject());
          }
        } finally {
          stmt.free();
        }
        return rows;
      },
    };
  },

  transaction<T extends (...args: any[]) => any>(fn: T): T {
    return ((...args: any[]) => {
      const database = requireRawDb();
      const isOuter = txDepth === 0;
      if (isOuter) {
        database.run('BEGIN');
      } else {
        database.run(`SAVEPOINT sp_${txDepth}`);
      }
      txDepth += 1;
      try {
        const result = fn(...args);
        txDepth -= 1;
        if (isOuter) {
          database.run('COMMIT');
          persistDatabase();
        } else {
          database.run(`RELEASE SAVEPOINT sp_${txDepth}`);
        }
        return result;
      } catch (err) {
        txDepth -= 1;
        try {
          if (isOuter) {
            database.run('ROLLBACK');
          } else {
            database.run(`ROLLBACK TO SAVEPOINT sp_${txDepth}`);
            database.run(`RELEASE SAVEPOINT sp_${txDepth}`);
          }
        } catch {
          // ignore rollback error
        }
        throw err;
      }
    }) as T;
  },
};

export async function initDatabase(): Promise<void> {
  if (rawDb) return;
  if (initPromise) {
    await initPromise;
    return;
  }

  initPromise = (async () => {
    ensureRuntimeDirs();
    const initSqlJs = (
      typeof (initSqlJsRaw as unknown) === 'function'
        ? initSqlJsRaw
        : (initSqlJsRaw as unknown as { default: InitSqlJsStatic }).default
    ) as InitSqlJsStatic;
    const SQL = await initSqlJs();

    if (fs.existsSync(DB_PATH)) {
      try {
        const buf = fs.readFileSync(DB_PATH);
        const walPath = `${DB_PATH}-wal`;
        const walEmptyOrMissing = !fs.existsSync(walPath) || fs.statSync(walPath).size === 0;
        if (buf.length >= 20 && (buf[18] === 2 || buf[19] === 2) && walEmptyOrMissing) {
          buf[18] = 1;
          buf[19] = 1;
        }
        rawDb = new SQL.Database(buf);
      } catch (err) {
        console.warn('Could not load existing SQLite file cleanly; initializing fresh database:', err);
        rawDb = new SQL.Database();
      }
    } else {
      rawDb = new SQL.Database();
    }

    isInitializing = true;
    try {
      rawDb.run('PRAGMA foreign_keys = ON');
      db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS navigation_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      destination TEXT NOT NULL,
      is_external INTEGER NOT NULL DEFAULT 0,
      visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      open_in_new_tab INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS pages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      hero_heading TEXT NOT NULL DEFAULT '',
      hero_subheading TEXT NOT NULL DEFAULT '',
      published INTEGER NOT NULL DEFAULT 1,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS page_sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      page_id INTEGER NOT NULL,
      section_type TEXT NOT NULL DEFAULT 'rich_text',
      title TEXT NOT NULL DEFAULT '',
      content_json TEXT NOT NULL DEFAULT '{}',
      visible INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      layout_variant TEXT NOT NULL DEFAULT 'standard',
      FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      summary TEXT NOT NULL DEFAULT '',
      description_html TEXT NOT NULL DEFAULT '',
      thumbnail_url TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      tools_json TEXT NOT NULL DEFAULT '[]',
      project_date TEXT NOT NULL DEFAULT '',
      external_url TEXT NOT NULL DEFAULT '',
      repo_url TEXT NOT NULL DEFAULT '',
      client TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'published',
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_category_map (
      project_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      PRIMARY KEY (project_id, category_id),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (category_id) REFERENCES project_categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS project_media (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image',
      url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS experience (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      organization TEXT NOT NULL,
      position TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      is_current INTEGER NOT NULL DEFAULT 0,
      skills_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL DEFAULT '',
      external_url TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS education (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      institution TEXT NOT NULL,
      degree TEXT NOT NULL,
      field TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      end_date TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      achievements_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS artwork (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      collection TEXT NOT NULL DEFAULT 'General',
      medium TEXT NOT NULL DEFAULT '',
      dimensions TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL,
      process_images_json TEXT NOT NULL DEFAULT '[]',
      caption TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS music_releases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist_name TEXT NOT NULL DEFAULT 'Saran K',
      release_type TEXT NOT NULL DEFAULT 'Single',
      release_date TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      audio_url TEXT NOT NULL DEFAULT '',
      soundcloud_url TEXT NOT NULL DEFAULT '',
      soundcloud_embed_url TEXT NOT NULL DEFAULT '',
      soundcloud_style TEXT NOT NULL DEFAULT 'classic',
      spotify_url TEXT NOT NULL DEFAULT '',
      youtube_url TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      tracks_json TEXT NOT NULL DEFAULT '[]',
      featured INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS social_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL UNIQUE,
      handle TEXT NOT NULL DEFAULT '',
      profile_url TEXT NOT NULL DEFAULT '',
      connected INTEGER NOT NULL DEFAULT 0,
      display_on_site INTEGER NOT NULL DEFAULT 1,
      api_mode TEXT NOT NULL DEFAULT 'official_embed',
      notes TEXT NOT NULL DEFAULT '',
      last_synced_at TEXT
    );

    CREATE TABLE IF NOT EXISTS social_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'manual',
      post_url TEXT NOT NULL DEFAULT '',
      embed_url TEXT NOT NULL DEFAULT '',
      thumbnail_url TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      author_handle TEXT NOT NULL DEFAULT '@sarank',
      published_at TEXT NOT NULL DEFAULT (datetime('now')),
      scheduled_for TEXT,
      pinned INTEGER NOT NULL DEFAULT 0,
      featured INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      inquiry_type TEXT NOT NULL DEFAULT 'General',
      subject TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

      const musicCols = (db.prepare("PRAGMA table_info('music_releases')").all() as Array<{ name: string }>).map((c) => c.name);
      if (!musicCols.includes('soundcloud_embed_url')) {
        db.exec("ALTER TABLE music_releases ADD COLUMN soundcloud_embed_url TEXT NOT NULL DEFAULT ''");
      }
      if (!musicCols.includes('soundcloud_style')) {
        db.exec("ALTER TABLE music_releases ADD COLUMN soundcloud_style TEXT NOT NULL DEFAULT 'classic'");
      }

      seedInitialData();
    } finally {
      isInitializing = false;
      persistDatabase();
    }
  })();

  await initPromise;
}

export function logActivity(action: string, entityType: string, summary: string): void {
  db.prepare(
    'INSERT INTO activity_log (action, entity_type, summary) VALUES (?, ?, ?)'
  ).run(action, entityType, summary);
}

function seedInitialData(): void {
  const settingsCount = db.prepare('SELECT COUNT(*) as c FROM site_settings').get() as { c: number };
  if (settingsCount.c === 0) {
    const defaultSettings: Record<string, unknown> = {
      general: {
        siteTitle: 'SARAN K — Multidisciplinary Studio & Archive',
        siteDescription: 'Portfolio and creative archive of Saran K: graphic design, digital art, programming, music production, and traditional sketching.',
        seoKeywords: 'Saran K, Graphic Design, Creative Developer, Digital Art, Experimental Music, Portfolio',
        ogImage: '/src/assets/images/hero_saran_studio_1796834323936.jpg',
        faviconUrl: '',
        maintenanceMode: false,
        maintenanceMessage: 'The studio archive is undergoing scheduled curation. Check back shortly.',
      },
      logo: {
        text: 'SARAN K',
        fontFamily: 'Archivo Black',
        fontSizeDesktop: 76,
        fontSizeHeader: 20,
        letterSpacing: '-0.04em',
        alignment: 'left',
        color: '',
        imageUrl: '',
      },
      theme: {
        polarity: 'light',
        bgColor: '#F7F5F0',
        surfaceColor: '#EFECE4',
        textColor: '#0B0B0B',
        mutedColor: '#55524C',
        borderColor: '#D6D2C7',
        accentColor: '#D9381E',
        headingFont: 'Plus Jakarta Sans',
        bodyFont: 'Plus Jakarta Sans',
        monoFont: 'JetBrains Mono',
        spacingScale: 'editorial',
        layoutDensity: 'asymmetric',
        animationsEnabled: true,
        customCursorEnabled: true,
        grainEnabled: true,
        customCss: '',
      },
      home: {
        heroKicker: 'Independent Practice · Visual Systems · Sound · Code',
        introText: "I'm Saran K — a multidisciplinary designer, artist, programmer and musician exploring the intersection of creativity and technology.",
        subIntro: 'Working across Swiss editorial typography, real-time creative software, charcoal figure studies, and experimental electronic sound from my studio desk.',
        heroImageUrl: '/src/assets/images/hero_saran_studio_1796834323936.jpg',
        heroImageCaption: 'Studio desk — modular patch, Swiss grid monograph, and sketchbooks',
        ctaLabel: 'Explore Selected Work',
        ctaLink: '/work',
        secondaryCtaLabel: 'Commission / Collaborate',
        secondaryCtaLink: '/contact',
        roles: [
          'Graphic Designer',
          'Digital Artist',
          'Programmer',
          'Musician',
          'Traditional Sketch Artist',
          'Creative Developer',
          'Student',
        ],
        sectionOrder: ['hero', 'featured_projects', 'artwork', 'music', 'social', 'contact_cta'],
        visibleSections: {
          hero: true,
          featured_projects: true,
          artwork: true,
          music: true,
          social: true,
          contact_cta: true,
        },
        sectionHeadings: {
          featured_projects: 'Selected Works',
          artwork: 'Art & Sketchbook Archive',
          music: 'Sound & Releases',
          social: 'Live Studio Feed',
          contact_cta: 'Start a Conversation',
        },
      },
      about: {
        heading: 'Practice, Process & Background',
        lead: 'Bridging Swiss editorial discipline, raw traditional drawing, expressive code, and tactile sound design.',
        bio: 'I am Saran K, a student and independent multidisciplinary creator building visual identities, generative web experiences, charcoal and ink studies, and electronic music. Rather than separating code from craft, I treat software architecture, grid typography, and harmonic synthesis as extensions of the same studio practice.',
        philosophy: 'Every medium informs the rest: sketching trains observation and line weight; programming teaches structure and generative systems; music shapes pacing, tension, and atmosphere; graphic design ties them into clear visual communication.',
        portraitUrl: '/src/assets/images/hero_saran_studio_1796834323936.jpg',
        skills: [
          'Editorial & Swiss Grid Typography',
          'Brand Identity Systems',
          'Full-Stack Web & Creative Coding',
          'Generative Audio-Visual Shaders',
          'Charcoal & Archival Ink Illustration',
          'Electronic Music Production & Mixing',
          'Motion Direction & Video Editing',
        ],
        tools: [
          'TypeScript / React / Node.js',
          'WebGL / GLSL / Canvas',
          'Figma / Illustrator / InDesign',
          'Blender / After Effects',
          'Ableton Live / Modular Synthesis',
          'Charcoal, Graphite & Cotton Rag',
        ],
        interests: [
          'Brutalist Architecture',
          'Swiss International Posters',
          'Analog Tape & Field Recording',
          'Independent Zine Publishing',
          'Algorithmic Typography',
        ],
        timeline: [
          { year: '2026', title: 'Launched Independent Multidisciplinary Studio & Archive', detail: 'Consolidated graphic design, software experiments, traditional sketches, and audio releases.' },
          { year: '2025', title: 'Audiovisual Installation — Oscillations Exhibition', detail: 'Designed and programmed real-time audio-reactive projections for campus design showcase.' },
          { year: '2024', title: 'First Editorial Monograph & Vinyl Sleeve Commission', detail: 'Art-directed printed poster series and tactile sleeve packaging for independent sound artists.' },
          { year: '2023', title: 'University Creative Computing & Visual Arts Cohort', detail: 'Began formal cross-disciplinary studies combining computer science with fine arts.' },
        ],
      },
      contact: {
        heading: 'Direct Contact & Commissions',
        subheading: 'Available for select freelance design direction, creative web development, bespoke illustration, and collaborative sound projects.',
        email: 'studio@sarank.design',
        location: 'Available Worldwide · Studio Practice',
        availabilityText: 'Open for commissions, collaborations, and experimental residencies.',
        inquiryTypes: [
          'Graphic Design & Branding',
          'Creative Web Development',
          'Digital / Traditional Art Commission',
          'Music / Sound Design',
          'General Collaboration',
        ],
        socialLinks: [
          { label: 'Instagram', url: 'https://www.instagram.com/' },
          { label: 'TikTok', url: 'https://www.tiktok.com/' },
          { label: 'Facebook', url: 'https://www.facebook.com/' },
          { label: 'SoundCloud', url: 'https://soundcloud.com/' },
          { label: 'Spotify', url: 'https://open.spotify.com/' },
          { label: 'YouTube', url: 'https://www.youtube.com/' },
        ],
      },
      footer: {
        copyrightText: '© 2026 Saran K. All works archived independently.',
        tagline: 'Graphic Design · Digital Art · Code · Sound',
        showTripleTapHint: false,
      },
    };

    const insertSetting = db.prepare(
      'INSERT INTO site_settings (key, value_json) VALUES (?, ?)'
    );
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, JSON.stringify(v));
    }
  }

  const navCount = db.prepare('SELECT COUNT(*) as c FROM navigation_items').get() as { c: number };
  if (navCount.c === 0) {
    const insertNav = db.prepare(
      'INSERT INTO navigation_items (label, destination, is_external, visible, sort_order, open_in_new_tab) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const items = [
      ['Work', '/work', 0, 1, 1, 0],
      ['Art', '/art', 0, 1, 2, 0],
      ['Music', '/music', 0, 1, 3, 0],
      ['Experience', '/experience', 0, 1, 4, 0],
      ['About', '/about', 0, 1, 5, 0],
      ['Social', '/social', 0, 1, 6, 0],
    ];
    for (const row of items) {
      insertNav.run(...row);
    }
  }

  const catCount = db.prepare('SELECT COUNT(*) as c FROM project_categories').get() as { c: number };
  if (catCount.c === 0) {
    const categories = [
      'Graphic Design',
      'Branding',
      'Visual Communication',
      'Digital Art',
      'Illustration',
      'Photography',
      'Video Editing',
      'Motion Graphics',
      'Programming',
      'Web Development',
      'Music Production',
      'Personal Experiments',
      'University Projects',
    ];
    const insertCat = db.prepare(
      'INSERT INTO project_categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
    );
    categories.forEach((name, idx) => {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      insertCat.run(name, slug, `${name} works and studio studies`, idx + 1);
    });
  }

  const projCount = db.prepare('SELECT COUNT(*) as c FROM projects').get() as { c: number };
  if (projCount.c === 0) {
    const insertProj = db.prepare(`
      INSERT INTO projects (
        title, slug, summary, description_html, thumbnail_url, video_url,
        tools_json, project_date, external_url, repo_url, client, role,
        status, featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const p1 = insertProj.run(
      'Kunsthalle Grid Monograph 224',
      'kunsthalle-grid-monograph',
      'A strict 12-column Swiss editorial exhibition poster system and folded print catalog celebrating contemporary modular typography.',
      '<p>Designed as an exploration of International Typographic Style constraints, <strong>Kunsthalle Grid Monograph 224</strong> pairs crisp vermilion structural rules with heavy condensed grotesque headlines on uncoated archival paper.</p><p>Each spread establishes an asymmetric rhythm where negative space carries equal structural weight alongside dense exhibition dates and spatial indices.</p>',
      '/src/assets/images/project_kinetic_type_1796834324260.jpg',
      '',
      JSON.stringify(['InDesign', 'Illustrator', 'Risograph Print', 'Custom Grid Tool']),
      '2026-02',
      'https://sarank.design',
      '',
      'Independent Editorial Study',
      'Art Direction & Typography',
      'published',
      1,
      1
    ).lastInsertRowid;

    const p2 = insertProj.run(
      'Oscillations — Real-Time Audio Wall',
      'oscillations-audio-wall',
      'Interactive audiovisual gallery installation translating live modular synthesizer frequencies into monochrome architectural waveforms.',
      '<p><strong>Oscillations</strong> bridges physical sound synthesis and generative spatial projection. Using custom Web Audio FFT analysis and GLSL line shaders, harmonic overtones sculpt crisp interference ribbons across raw concrete walls.</p><p>Built during a university creative technology residency to examine how acoustic tension translates directly into brutalist spatial geometry.</p>',
      '/src/assets/images/project_generative_sound_1796834325235.jpg',
      '',
      JSON.stringify(['TypeScript', 'WebGL / GLSL', 'Web Audio API', 'Modular Synth']),
      '2025-11',
      'https://sarank.design',
      'https://github.com/',
      'University Design Showcase',
      'Creative Developer & Sound Artist',
      'published',
      1,
      2
    ).lastInsertRowid;

    const p3 = insertProj.run(
      'Monolith — Deconstructivist Print Series',
      'monolith-print-series',
      'Fragmented architectural forms and stochastic halftone textures printed as a limited edition archival monograph.',
      '<p>Combining procedural geometry scripts with hand-retouched ink grain, the <strong>Monolith</strong> series investigates tension between rigid structural planes and organic print imperfections.</p>',
      '/src/assets/images/art_digital_brutalist_1796834325227.jpg',
      '',
      JSON.stringify(['Blender', 'Processing', 'Photoshop', 'Archival Inkjet']),
      '2025-08',
      '',
      '',
      'Personal Experiment',
      'Digital Artist',
      'published',
      1,
      3
    ).lastInsertRowid;

    const p4 = insertProj.run(
      'Systematic Noise — Sleeve & Sonic Identity',
      'systematic-noise-identity',
      'Tactile blind-embossed vinyl packaging, motion teasers, and an accompanying 4-track experimental electronic EP.',
      '<p>A unified release spanning music production and physical packaging design. The split obsidian-and-bone cover echoes the contrast between sub-bass drones and percussive digital clicks.</p>',
      '/src/assets/images/music_cover_monolith_1796834325161.jpg',
      '',
      JSON.stringify(['Ableton Live', 'Illustrator', 'After Effects']),
      '2025-05',
      'https://soundcloud.com/',
      '',
      'Self-Released / RE003',
      'Musician & Packaging Designer',
      'published',
      0,
      4
    ).lastInsertRowid;

    const p5 = insertProj.run(
      'Studio Archive Engine',
      'studio-archive-engine',
      'Custom full-stack editorial publishing platform and Swiss-grid design system crafted for rapid multimodal curation.',
      '<p>Engineered from scratch with TypeScript, React, and SQLite to give independent artists complete ownership over typography, grids, audio players, and exhibition archives.</p>',
      '/src/assets/images/hero_saran_studio_1796834323936.jpg',
      '',
      JSON.stringify(['React', 'TypeScript', 'Express', 'SQLite', 'Tailwind CSS']),
      '2026-03',
      '',
      'https://github.com/',
      'Internal Studio Tooling',
      'Programmer & System Designer',
      'published',
      0,
      5
    ).lastInsertRowid;

    const cats = db.prepare('SELECT id, name FROM project_categories').all() as Array<{ id: number; name: string }>;
    const catByName = new Map(cats.map((c) => [c.name, c.id]));
    const mapStmt = db.prepare('INSERT INTO project_category_map (project_id, category_id) VALUES (?, ?)');
    const linkCats = (pid: number | bigint, names: string[]) => {
      for (const n of names) {
        const cid = catByName.get(n);
        if (cid) mapStmt.run(pid, cid);
      }
    };
    linkCats(p1, ['Graphic Design', 'Visual Communication', 'Branding']);
    linkCats(p2, ['Programming', 'Web Development', 'Music Production', 'University Projects', 'Motion Graphics']);
    linkCats(p3, ['Digital Art', 'Illustration', 'Personal Experiments']);
    linkCats(p4, ['Music Production', 'Branding', 'Graphic Design']);
    linkCats(p5, ['Programming', 'Web Development', 'Personal Experiments']);

    const mediaStmt = db.prepare('INSERT INTO project_media (project_id, media_type, url, caption, sort_order) VALUES (?, ?, ?, ?, ?)');
    mediaStmt.run(p1, 'image', '/src/assets/images/project_kinetic_type_1796834324260.jpg', 'Primary exhibition foldout spread on 180gsm cotton paper', 1);
    mediaStmt.run(p1, 'image', '/src/assets/images/hero_saran_studio_1796834323936.jpg', 'Grid construction studies and desk layout', 2);
    mediaStmt.run(p2, 'image', '/src/assets/images/project_generative_sound_1796834325235.jpg', 'Gallery installation view with live audio waveform projection', 1);
  }

  const artCount = db.prepare('SELECT COUNT(*) as c FROM artwork').get() as { c: number };
  if (artCount.c === 0) {
    const insertArt = db.prepare(`
      INSERT INTO artwork (title, collection, medium, dimensions, year, image_url, process_images_json, caption, featured, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertArt.run(
      'Cathedral Facade Study IV',
      'Architectural Charcoal & Ink',
      'Charcoal & Archival Ink on Cotton Rag',
      '42 × 59.4 cm',
      '2025',
      '/src/assets/images/art_charcoal_study_1796834324988.jpg',
      JSON.stringify(['/src/assets/images/hero_saran_studio_1796834323936.jpg']),
      'On-location structural contour study balancing disciplined architectural crosshatching with loose graphite sky washes.',
      1,
      1
    );
    insertArt.run(
      'Fragmented Monolith No. 8',
      'Deconstructivist Digital Prints',
      'Procedural Halftone & Digital Collage',
      '50 × 70 cm',
      '2026',
      '/src/assets/images/art_digital_brutalist_1796834325227.jpg',
      JSON.stringify([]),
      'High-contrast brutalist study pairing stochastic dot screens with a single sharp vermilion plane.',
      1,
      2
    );
    insertArt.run(
      'Modular Desk Sketchbook Spread',
      'Studio Process Studies',
      'Graphite & Fountain Pen',
      '21 × 29.7 cm',
      '2026',
      '/src/assets/images/hero_saran_studio_1796834323936.jpg',
      JSON.stringify([]),
      'Rapid compositional thumbnails exploring human form alongside spatial grid algorithms.',
      0,
      3
    );
    insertArt.run(
      'Resonance Ring Relief',
      'Deconstructivist Digital Prints',
      'Embossing & Matte Pigment Print',
      '31.5 × 31.5 cm',
      '2025',
      '/src/assets/images/music_cover_monolith_1796834325161.jpg',
      JSON.stringify([]),
      'Tactile concentric interference study developed alongside the Systematic Noise sound release.',
      1,
      4
    );
  }

  const musicCount = db.prepare('SELECT COUNT(*) as c FROM music_releases').get() as { c: number };
  if (musicCount.c === 0) {
    const insertMusic = db.prepare(`
      INSERT INTO music_releases (
        title, artist_name, release_type, release_date, cover_url, audio_url,
        soundcloud_url, spotify_url, youtube_url, description, tracks_json, featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertMusic.run(
      'Systematic Noise — Resonance EP',
      'Saran K',
      'EP',
      '2025-10-18',
      '/src/assets/images/music_cover_monolith_1796834325161.jpg',
      '',
      'https://soundcloud.com/',
      'https://open.spotify.com/',
      'https://www.youtube.com/',
      'Four electro-acoustic and modular synthesis studies built from tape-saturated field recordings, resonant filters, and polyrhythmic clock dividers.',
      JSON.stringify([
        { number: '01', title: 'Concrete Resonance', duration: '04:12', bpm: '118' },
        { number: '02', title: 'Swiss Grid Pulse', duration: '03:48', bpm: '126' },
        { number: '03', title: 'Charcoal Dust (Interlude)', duration: '02:35', bpm: '92' },
        { number: '04', title: 'Phase Lock 09', duration: '05:19', bpm: '132' },
      ]),
      1,
      1
    );
    insertMusic.run(
      'Oscillations Live Patch (Gallery Mix)',
      'Saran K',
      'Live Recording',
      '2025-11-24',
      '/src/assets/images/project_generative_sound_1796834325235.jpg',
      '',
      'https://soundcloud.com/',
      '',
      'https://www.youtube.com/',
      'Continuous 18-minute live modular recording performed alongside the Oscillations generative projection wall.',
      JSON.stringify([
        { number: '01', title: 'Oscillations Movement I–III (Live)', duration: '18:04', bpm: '112' },
      ]),
      1,
      2
    );
  }

  const expCount = db.prepare('SELECT COUNT(*) as c FROM experience').get() as { c: number };
  if (expCount.c === 0) {
    const insertExp = db.prepare(`
      INSERT INTO experience (organization, position, description, start_date, end_date, is_current, skills_json, image_url, external_url, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertExp.run(
      'Independent Studio Practice',
      'Multidisciplinary Designer, Artist & Creative Developer',
      'Partnering with cultural spaces, independent musicians, and startups to build bespoke brand identities, editorial web platforms, and audiovisual assets.',
      '2024-01',
      'Present',
      1,
      JSON.stringify(['Brand Systems', 'React & TypeScript', 'Editorial Design', 'Sound Design']),
      '/src/assets/images/project_kinetic_type_1796834324260.jpg',
      'https://sarank.design',
      1
    );
    insertExp.run(
      'University Creative Computing Lab',
      'Student Researcher & Visual Systems Collaborator',
      'Built real-time projection mapping software, interactive exhibition tools, and curated seasonal art-and-code showcases.',
      '2024-09',
      '2026-05',
      1,
      JSON.stringify(['WebGL', 'Audio-Reactive Shaders', 'Exhibition Design', 'Curation']),
      '/src/assets/images/project_generative_sound_1796834325235.jpg',
      '',
      2
    );
    insertExp.run(
      'Atelier Kinetik Collective',
      'Graphic Design & Motion Intern',
      'Contributed typographic layouts, social motion loops, and print production mechanicals for cultural festival campaigns.',
      '2023-06',
      '2023-11',
      0,
      JSON.stringify(['Swiss Typography', 'Motion Graphics', 'Print Production']),
      '',
      '',
      3
    );
  }

  const eduCount = db.prepare('SELECT COUNT(*) as c FROM education').get() as { c: number };
  if (eduCount.c === 0) {
    const insertEdu = db.prepare(`
      INSERT INTO education (institution, degree, field, start_date, end_date, description, achievements_json, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertEdu.run(
      'School of Computing & Visual Design',
      'Undergraduate Honours Degree (Ongoing)',
      'Computer Science & Multidisciplinary Design',
      '2023',
      '2027',
      'Combining software engineering fundamentals, graphics programming, and visual communication studio coursework.',
      JSON.stringify([
        'Lead Creative Technologist — Annual Exhibition',
        'Dean’s Honors List for Interdisciplinary Studio Projects',
      ]),
      1
    );
    insertEdu.run(
      'Independent Fine Arts & Sound Workshop',
      'Studio Residency & Classical Drawing Track',
      'Charcoal Figure Study, Printmaking & Modular Synthesis',
      '2021',
      '2023',
      'Intensive traditional sketching, archival ink illustration, and analog audio synthesis mentorship.',
      JSON.stringify(['Exhibited Charcoal Architecture Series']),
      2
    );
  }

  const socAccCount = db.prepare('SELECT COUNT(*) as c FROM social_accounts').get() as { c: number };
  if (socAccCount.c === 0) {
    const insertAcc = db.prepare(`
      INSERT INTO social_accounts (platform, handle, profile_url, connected, display_on_site, api_mode, notes, last_synced_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    `);
    insertAcc.run('Instagram', '@sarank.studio', 'https://www.instagram.com/', 1, 1, 'official_embed', 'Visual diary, sketches, and poster process frames.');
    insertAcc.run('TikTok', '@sarank.sounds', 'https://www.tiktok.com/', 1, 1, 'official_embed', 'Modular synth patches, time-lapse charcoal drawings, and code loops.');
    insertAcc.run('Facebook', 'Saran K Studio', 'https://www.facebook.com/', 1, 1, 'official_embed', 'Exhibition announcements and studio notes.');
  }

  const socPostCount = db.prepare('SELECT COUNT(*) as c FROM social_posts').get() as { c: number };
  if (socPostCount.c === 0) {
    const insertPost = db.prepare(`
      INSERT INTO social_posts (
        platform, source_type, post_url, embed_url, thumbnail_url, caption,
        author_handle, published_at, pinned, featured, hidden, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertPost.run(
      'Instagram',
      'manual',
      'https://www.instagram.com/',
      '',
      '/src/assets/images/project_kinetic_type_1796834324260.jpg',
      'Proofing the Kunsthalle Grid Monograph 224 test prints on 180gsm cotton rag. Vermilion grid marks locked.',
      '@sarank.studio',
      '2026-12-04T14:20:00Z',
      1,
      1,
      0,
      1
    );
    insertPost.run(
      'TikTok',
      'manual',
      'https://www.tiktok.com/',
      '',
      '/src/assets/images/project_generative_sound_1796834325235.jpg',
      'Patching the clock divider into the WebGL waveform wall — zero-latency FFT feedback test in the gallery.',
      '@sarank.sounds',
      '2026-12-01T18:45:00Z',
      0,
      1,
      0,
      2
    );
    insertPost.run(
      'Instagram',
      'manual',
      'https://www.instagram.com/',
      '',
      '/src/assets/images/art_charcoal_study_1796834324988.jpg',
      'Morning charcoal & ink study. Keeping raw smudges intact on the rag edges.',
      '@sarank.studio',
      '2026-11-26T09:15:00Z',
      0,
      1,
      0,
      3
    );
    insertPost.run(
      'Facebook',
      'manual',
      'https://www.facebook.com/',
      '',
      '/src/assets/images/music_cover_monolith_1796834325161.jpg',
      'Systematic Noise — Resonance EP is now archived with full track notes and studio stems.',
      'Saran K Studio',
      '2026-11-19T12:00:00Z',
      0,
      0,
      0,
      4
    );
  }

  const pageCount = db.prepare('SELECT COUNT(*) as c FROM pages').get() as { c: number };
  if (pageCount.c === 0) {
    const pageId = db.prepare(`
      INSERT INTO pages (slug, title, description, hero_heading, hero_subheading, published, is_system, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'manifesto',
      'Studio Manifesto',
      'Notes on Swiss grids, handmade marks, code craft, and sound architecture.',
      'Form Follows Friction',
      'Working notes from the intersection of graphic systems, traditional drawing, programming, and sound.',
      1,
      0,
      1
    ).lastInsertRowid;

    db.prepare(`
      INSERT INTO page_sections (page_id, section_type, title, content_json, visible, sort_order, layout_variant)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      pageId,
      'rich_text',
      '01. Why Multidisciplinary Work Matters',
      JSON.stringify({
        body: '<p>Specialization often optimizes away surprise. Moving daily between charcoal dust, TypeScript modules, Swiss typographic grids, and modular synthesis keeps each discipline honest.</p><p>This archive documents finished commissions alongside unpolished process studies so the thinking remains visible.</p>',
      }),
      1,
      1,
      'editorial'
    );
  }

  const logCount = db.prepare('SELECT COUNT(*) as c FROM activity_log').get() as { c: number };
  if (logCount.c === 0) {
    logActivity('seed', 'system', 'Initialized Saran K multidisciplinary portfolio and archive');
  }
}
