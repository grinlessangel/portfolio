import express from 'express';
import { syncEnvAdminIfConfigured } from './auth.ts';
import { initDatabase } from './db.ts';
import { registerRoutes } from './routes.ts';

export async function createApp(): Promise<express.Express> {
  await initDatabase();
  syncEnvAdminIfConfigured();

  const app = express();
  app.set('trust proxy', 1);

  // Restore original rewritten path when invoked through Vercel /api/index.cjs?__vpath=...
  app.use((req, _res, next) => {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const vpath = parsed.searchParams.get('__vpath');
      if (vpath && vpath.startsWith('/')) {
        parsed.searchParams.delete('__vpath');
        const qs = parsed.searchParams.toString();
        req.url = qs ? `${vpath}?${qs}` : vpath;
      }
    } catch {
      // ignore malformed URL
    }
    next();
  });

  app.use(express.json({ limit: '4mb' }));
  app.use(express.urlencoded({ extended: true, limit: '4mb' }));

  registerRoutes(app);
  return app;
}
