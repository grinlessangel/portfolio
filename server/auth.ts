import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

const SESSION_COOKIE_NAME = 'saran_admin_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface RateEntry {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, RateEntry>();
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

export function checkRateLimit(req: Request, res: Response): boolean {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (entry && entry.resetAt > now) {
    if (entry.count >= MAX_ATTEMPTS) {
      const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.status(429).json({
        error: `Too many authentication attempts. Try again in ${retryAfterSeconds} seconds.`,
        retryAfterSeconds,
      });
      return false;
    }
    entry.count += 1;
  } else {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
  }
  return true;
}

export function resetRateLimit(req: Request): void {
  loginAttempts.delete(getClientIp(req));
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getSessionSecret(): string {
  const explicit = (process.env.SESSION_SECRET || '').trim();
  if (explicit) return explicit;

  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (envPass) {
    const envUser = (process.env.ADMIN_USERNAME || 'saran').trim();
    return crypto
      .createHash('sha256')
      .update(`saran-portfolio-session:${envUser}:${envPass}`)
      .digest('hex');
  }

  const stored = db
    .prepare("SELECT value_json FROM site_settings WHERE key = '_session_secret'")
    .get() as { value_json: string } | undefined;
  if (stored?.value_json) {
    try {
      const parsed = JSON.parse(stored.value_json);
      if (typeof parsed === 'string' && parsed.length >= 32) {
        return parsed;
      }
    } catch {
      // regenerate below
    }
  }

  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(
    "INSERT OR REPLACE INTO site_settings (key, value_json, updated_at) VALUES ('_session_secret', ?, datetime('now'))"
  ).run(JSON.stringify(generated));
  return generated;
}

interface SessionPayload {
  aid: number;
  u: string;
  ver: string;
  exp: number;
}

function signSessionToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (
      typeof parsed?.aid !== 'number' ||
      typeof parsed?.u !== 'string' ||
      typeof parsed?.ver !== 'string' ||
      typeof parsed?.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

export function syncEnvAdminIfConfigured(): void {
  const envUser = (process.env.ADMIN_USERNAME || 'saran').trim();
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (!envPass) return;

  const existing = db.prepare('SELECT id FROM admin_users WHERE username = ?').get(envUser) as { id: number } | undefined;
  const deterministicSalt = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`env-admin-salt:${envUser}`)
    .digest('hex')
    .slice(0, 32);
  const { hash, salt } = hashPassword(envPass, deterministicSalt);
  if (existing) {
    db.prepare(
      "UPDATE admin_users SET password_hash = ?, salt = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(hash, salt, existing.id);
  } else {
    db.prepare(
      'INSERT INTO admin_users (username, password_hash, salt) VALUES (?, ?, ?)'
    ).run(envUser, hash, salt);
  }
}

export function hasAnyAdminUser(): boolean {
  const row = db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number };
  return row.c > 0;
}

export function createSession(adminId: number, res: Response, req: Request): void {
  const user = db
    .prepare('SELECT id, username, password_hash FROM admin_users WHERE id = ?')
    .get(adminId) as { id: number; username: string; password_hash: string } | undefined;
  if (!user) {
    throw new Error('Cannot create session for unknown admin user.');
  }

  const expiresMs = Date.now() + SESSION_TTL_MS;
  const token = signSessionToken({
    aid: user.id,
    u: user.username,
    ver: user.password_hash.slice(0, 12),
    exp: expiresMs,
  });

  const isSecureContext =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL);

  const cookieParts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];

  if (isSecureContext) {
    cookieParts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    cookieParts.push('SameSite=Lax');
  }

  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function clearSession(req: Request, res: Response): void {
  const isSecureContext =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL);

  const parts = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isSecureContext) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface AuthenticatedRequest extends Request {
  adminUser?: { id: number; username: string };
}

export function getAuthenticatedAdmin(req: Request): { id: number; username: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const user = db
    .prepare('SELECT id, username, password_hash FROM admin_users WHERE username = ?')
    .get(payload.u) as { id: number; username: string; password_hash: string } | undefined;

  if (!user) return null;
  if (user.password_hash.slice(0, 12) !== payload.ver) {
    return null;
  }
  return { id: user.id, username: user.username };
}

export function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'XMLHttpRequest') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to 403
    }
  }
  res.status(403).json({ error: 'Invalid request origin.' });
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const admin = getAuthenticatedAdmin(req);
  if (!admin) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.adminUser = admin;
  next();
}
