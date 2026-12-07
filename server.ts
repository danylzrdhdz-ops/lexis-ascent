// Local server: runs the API (api/index.ts, the same code Vercel deploys) plus
// the Vite dev server or the built frontend. On Vercel this file is not used.
import express from 'express';
import path from 'path';
import app from './api/index.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lexis Ascent server running at http://localhost:${PORT}`);
  });
}

startServer();
