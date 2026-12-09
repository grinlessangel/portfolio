import express from 'express';
import { syncEnvAdminIfConfigured } from './auth.ts';
import { initDatabase } from './db.ts';
import { registerRoutes } from './routes.ts';

export async function createApp(): Promise<express.Express> {
  await initDatabase();
  syncEnvAdminIfConfigured();

  const app = express();
  app.set('trust proxy', 1);

  // Restore original rewritten path when invoked through Vercel /api/index?__vpath=...
  app.use((req, _res, next) => {
    const rawVPath = req.query.__vpath;
    const vpath = Array.isArray(rawVPath) ? rawVPath[0] : rawVPath;
    if (typeof vpath === 'string' && vpath.startsWith('/')) {
      const qIdx = req.url.indexOf('?');
      const params = new URLSearchParams(qIdx >= 0 ? req.url.slice(qIdx + 1) : '');
      params.delete('__vpath');
      const qs = params.toString();
      req.url = qs ? `${vpath}?${qs}` : vpath;
      if (req.query && '__vpath' in req.query) {
        delete req.query.__vpath;
      }
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  registerRoutes(app);
  return app;
}
