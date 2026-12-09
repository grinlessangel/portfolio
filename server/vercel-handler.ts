import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from './app.ts';

const appPromise = createApp().catch((err) => {
  console.error('Vercel serverless init error:', err);
  throw err;
});

export async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await appPromise;
    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    console.error('Vercel serverless request error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error: err instanceof Error ? err.message : 'Serverless initialization failed.',
        })
      );
    }
  }
}

export default handler;
