import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { orchestrateEventPlan, type StreamEvent } from './server/agents.ts';
import { formatGeminiError } from './server/geminiClient.ts';
import type { EventInput, WorkhorseOutput } from './src/shared/types.ts';
import { validateEventInput, validateEventPlanProgrammatically } from './src/shared/validator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

export interface ApiAppDeps {
  orchestrate?: typeof orchestrateEventPlan;
}

export function createApiApp(deps?: ApiAppDeps) {
  const orchestrate = deps?.orchestrate ?? orchestrateEventPlan;
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'trio-agentic-event-planner',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Standalone programmatic validation endpoint
  app.post('/api/plan/validate', (req, res) => {
    try {
      const { plan, input } = req.body as { plan?: WorkhorseOutput; input?: EventInput };
      if (!plan || !input) {
        res.status(400).json({ error: 'Both plan and input payloads are required.' });
        return;
      }
      const report = validateEventPlanProgrammatically(plan, input);
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Validation failed.' });
    }
  });

  // Multi-agent event generation endpoint with Server-Sent Events (SSE)
  app.post('/api/plan/generate', async (req, res) => {
    const raw = req.body as Partial<EventInput>;
    const validationErrors = validateEventInput(raw);
    if (validationErrors.length > 0) {
      res.status(400).json({ error: validationErrors[0], errors: validationErrors });
      return;
    }

    const cleanInput: EventInput = {
      eventType: String(raw.eventType).trim(),
      eventDate: String(raw.eventDate).trim(),
      totalBudgetInr: Math.round(Number(raw.totalBudgetInr)),
      guestCount: Math.round(Number(raw.guestCount)),
      additionalNotes: typeof raw.additionalNotes === 'string' ? raw.additionalNotes.trim().slice(0, 600) : '',
    };

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const emit = (event: StreamEvent) => {
      if (closed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    try {
      await orchestrate(cleanInput, emit);
    } catch (err) {
      const message = formatGeminiError(err);
      emit({ type: 'error', message });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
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
