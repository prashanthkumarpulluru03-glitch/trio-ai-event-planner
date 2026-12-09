import type { IncomingMessage, ServerResponse } from 'node:http';
import { orchestrateEventPlan, type StreamEvent } from './agents.ts';
import { formatGeminiError } from './geminiClient.ts';
import type { EventInput, WorkhorseOutput } from '../src/shared/types.ts';
import { validateEventInput, validateEventPlanProgrammatically } from '../src/shared/validator.ts';

const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ApiHandlerDeps {
  orchestrate?: typeof orchestrateEventPlan;
}

export type NodeHttpRequest = IncomingMessage & {
  body?: unknown;
};

export type NodeHttpResponse = ServerResponse & {
  flushHeaders?: () => void;
};

class HttpPayloadError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function sendJson(res: NodeHttpResponse, statusCode: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function enforceMethod(req: NodeHttpRequest, res: NodeHttpResponse, allowed: string[]): boolean {
  const method = (req.method || 'GET').toUpperCase();
  if (allowed.includes(method)) {
    return true;
  }
  res.setHeader('Allow', allowed.join(', '));
  sendJson(res, 405, { error: `Method ${method} not allowed. Use ${allowed.join(' or ')}.` });
  return false;
}

async function readJsonBody(req: NodeHttpRequest): Promise<unknown> {
  // Support runtimes that pre-parse req.body (Express json middleware & Vercel Node runtime)
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (!trimmed) return {};
      try {
        return JSON.parse(trimmed);
      } catch {
        throw new HttpPayloadError(400, 'Request body must be valid JSON.');
      }
    }
    if (Buffer.isBuffer(req.body)) {
      const text = req.body.toString('utf8').trim();
      if (!text) return {};
      try {
        return JSON.parse(text);
      } catch {
        throw new HttpPayloadError(400, 'Request body must be valid JSON.');
      }
    }
    if (typeof req.body === 'object') {
      return req.body;
    }
    throw new HttpPayloadError(400, 'Request body must be a JSON object.');
  }

  // Fallback: read directly from the Node IncomingMessage stream
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_JSON_BODY_BYTES) {
      throw new HttpPayloadError(413, 'Request payload exceeds the 2 MB limit.');
    }
    chunks.push(buf);
  }

  const rawText = Buffer.concat(chunks).toString('utf8').trim();
  if (!rawText) return {};

  try {
    return JSON.parse(rawText);
  } catch {
    throw new HttpPayloadError(400, 'Request body must be valid JSON.');
  }
}

export function handleHealthRequest(req: NodeHttpRequest, res: NodeHttpResponse): void {
  if (!enforceMethod(req, res, ['GET', 'HEAD'])) return;

  if ((req.method || '').toUpperCase() === 'HEAD') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end();
    return;
  }

  sendJson(res, 200, {
    ok: true,
    service: 'trio-agentic-event-planner',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

export async function handleValidatePlanRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse
): Promise<void> {
  if (!enforceMethod(req, res, ['POST'])) return;

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof HttpPayloadError) {
      sendJson(res, err.statusCode, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: 'Invalid request body.' });
    return;
  }

  try {
    const payload = (body && typeof body === 'object' ? body : {}) as {
      plan?: WorkhorseOutput;
      input?: EventInput;
    };

    if (
      !payload.plan ||
      typeof payload.plan !== 'object' ||
      !payload.input ||
      typeof payload.input !== 'object'
    ) {
      sendJson(res, 400, { error: 'Both plan and input payloads are required.' });
      return;
    }

    const report = validateEventPlanProgrammatically(payload.plan, payload.input);
    sendJson(res, 200, report);
  } catch (err) {
    sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Validation failed.',
    });
  }
}

export async function handleGeneratePlanRequest(
  req: NodeHttpRequest,
  res: NodeHttpResponse,
  deps?: ApiHandlerDeps
): Promise<void> {
  if (!enforceMethod(req, res, ['POST'])) return;

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err instanceof HttpPayloadError) {
      sendJson(res, err.statusCode, { error: err.message });
      return;
    }
    sendJson(res, 400, { error: 'Invalid request body.' });
    return;
  }

  const raw = (body && typeof body === 'object' ? body : {}) as Partial<EventInput>;
  const validationErrors = validateEventInput(raw);
  if (validationErrors.length > 0) {
    sendJson(res, 400, { error: validationErrors[0], errors: validationErrors });
    return;
  }

  const cleanInput: EventInput = {
    eventType: String(raw.eventType).trim(),
    eventDate: String(raw.eventDate).trim(),
    totalBudgetInr: Math.round(Number(raw.totalBudgetInr)),
    guestCount: Math.round(Number(raw.guestCount)),
    additionalNotes:
      typeof raw.additionalNotes === 'string' ? raw.additionalNotes.trim().slice(0, 600) : '',
  };

  res.statusCode = 200;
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

  const orchestrate = deps?.orchestrate ?? orchestrateEventPlan;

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
}
