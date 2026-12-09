import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleGeneratePlanRequest,
  handleHealthRequest,
  handleValidatePlanRequest,
  type ApiHandlerDeps,
} from './server/handlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

export type ApiAppDeps = ApiHandlerDeps;

export function createApiApp(deps?: ApiAppDeps) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    handleHealthRequest(req, res);
  });

  // Standalone programmatic validation endpoint
  app.post('/api/plan/validate', async (req, res) => {
    await handleValidatePlanRequest(req, res);
  });

  // Multi-agent event generation endpoint with Server-Sent Events (SSE)
  app.post('/api/plan/generate', async (req, res) => {
    await handleGeneratePlanRequest(req, res, deps);
  });

  return app;
}

async function createServer() {
  const app = createApiApp();

  // Mount Vite middleware in development or static dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRIO server running at http://localhost:${PORT}`);
  });
}

const isDirectExecution =
  typeof process.argv[1] === 'string' && path.resolve(process.argv[1]) === __filename;

if (isDirectExecution) {
  createServer().catch((err) => {
    console.error('Failed to start TRIO server:', err);
    process.exit(1);
  });
}
