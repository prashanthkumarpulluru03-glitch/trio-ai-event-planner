import assert from 'node:assert/strict';
import fs from 'node:fs';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import healthHandler from '../api/health.ts';
import generateHandler, { maxDuration as generateMaxDuration } from '../api/plan/generate.ts';
import validateHandler from '../api/plan/validate.ts';
import {
  handleGeneratePlanRequest,
  type NodeHttpRequest,
  type NodeHttpResponse,
} from '../server/handlers.ts';
import type { StreamEvent } from '../server/agents.ts';
import { buildSampleEventPlan } from '../src/data/samplePlan.ts';

function parseSsePayloads(rawText: string): StreamEvent[] {
  return rawText
    .split('\n\n')
    .flatMap((chunk) => chunk.split('\n'))
    .filter((line) => line.startsWith('data:'))
    .map((line) => JSON.parse(line.slice(5).trim()) as StreamEvent);
}

describe('Vercel serverless API endpoints (/api/health, /api/plan/validate, /api/plan/generate)', () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    // Emulate Vercel's route dispatch (including optional pre-parsed req.body via query flag)
    server = http.createServer(async (req, res) => {
      const nodeReq = req as NodeHttpRequest;
      const nodeRes = res as NodeHttpResponse;
      const url = new URL(req.url || '/', 'http://127.0.0.1');

      // When ?preparsed=1 is passed, mimic Vercel's automatic JSON body pre-parsing
      if (url.searchParams.get('preparsed') === '1' && req.method === 'POST') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.from(chunk));
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        nodeReq.body = raw ? JSON.parse(raw) : {};
      }

      if (url.pathname === '/api/health') {
        healthHandler(nodeReq, nodeRes);
        return;
      }

      if (url.pathname === '/api/plan/validate') {
        await validateHandler(nodeReq, nodeRes);
        return;
      }

      if (url.pathname === '/api/plan/generate') {
        if (url.searchParams.get('stub') === '1') {
          await handleGeneratePlanRequest(nodeReq, nodeRes, {
            orchestrate: async (input, emit) => {
              if (input.eventType === 'TRIGGER_UPSTREAM_FAIL') {
                throw new Error('503 UNAVAILABLE');
              }
              const sample = buildSampleEventPlan();
              emit({
                type: 'agent_status',
                agent: 'mastermind',
                status: 'completed',
                message: 'Blueprint ready',
                round: 0,
              });
              emit({
                type: 'complete',
                result: { ...sample, isSample: false, input },
              });
              return { ...sample, isSample: false, input };
            },
          });
          return;
        }
        await generateHandler(nodeReq, nodeRes);
        return;
      }

      res.statusCode = 404;
      res.end('Not found');
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('api/health.ts returns 200 JSON on GET and 405 on POST', async () => {
    const getRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(getRes.status, 200);
    const body = (await getRes.json()) as Record<string, unknown>;
    assert.equal(body.ok, true);
    assert.equal(body.service, 'trio-agentic-event-planner');
    assert.equal(typeof body.geminiConfigured, 'boolean');
    assert.equal('GEMINI_API_KEY' in body, false);

    const postRes = await fetch(`${baseUrl}/api/health`, { method: 'POST' });
    assert.equal(postRes.status, 405);
  });

  it('api/plan/validate.ts handles raw streams, pre-parsed Vercel bodies, and malformed JSON', async () => {
    const sample = buildSampleEventPlan();
    const flawedRound0 = sample.revisionHistory[0].workhorseOutput;

    const rawRes = await fetch(`${baseUrl}/api/plan/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: flawedRound0, input: sample.input }),
    });
    assert.equal(rawRes.status, 200);
    const rawReport = (await rawRes.json()) as { isValid: boolean; overlaps: unknown[] };
    assert.equal(rawReport.isValid, false);
    assert.equal(rawReport.overlaps.length, 1);

    const preParsedRes = await fetch(`${baseUrl}/api/plan/validate?preparsed=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: sample.workhorse, input: sample.input }),
    });
    assert.equal(preParsedRes.status, 200);
    const preParsedReport = (await preParsedRes.json()) as { isValid: boolean };
    assert.equal(preParsedReport.isValid, true);

    const badJsonRes = await fetch(`${baseUrl}/api/plan/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    assert.equal(badJsonRes.status, 400);
  });

  it('api/plan/generate.ts exports maxDuration >= 60 and enforces method and input validation', async () => {
    assert.ok(generateMaxDuration >= 60);

    const getRes = await fetch(`${baseUrl}/api/plan/generate`);
    assert.equal(getRes.status, 405);

    const invalidRes = await fetch(`${baseUrl}/api/plan/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: '',
        eventDate: '2026-12-30',
        totalBudgetInr: -100,
        guestCount: 0,
      }),
    });
    assert.equal(invalidRes.status, 400);
    const errBody = (await invalidRes.json()) as { error: string; errors: string[] };
    assert.ok(errBody.errors.length >= 3);
  });

  it('api/plan/generate streams SSE events cleanly with pre-parsed Vercel body and handles errors', async () => {
    const okRes = await fetch(`${baseUrl}/api/plan/generate?preparsed=1&stub=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'Hackathon Demo Day',
        eventDate: '2026-12-30',
        totalBudgetInr: 95000,
        guestCount: 120,
      }),
    });
    assert.equal(okRes.status, 200);
    assert.match(okRes.headers.get('content-type') || '', /text\/event-stream/);
    const okEvents = parseSsePayloads(await okRes.text());
    const complete = okEvents.find((e) => e.type === 'complete');
    assert.ok(complete && complete.type === 'complete');
    assert.equal(complete.result.input.eventType, 'Hackathon Demo Day');

    const failRes = await fetch(`${baseUrl}/api/plan/generate?preparsed=1&stub=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'TRIGGER_UPSTREAM_FAIL',
        eventDate: '2026-12-30',
        totalBudgetInr: 95000,
        guestCount: 120,
      }),
    });
    assert.equal(failRes.status, 200);
    const failEvents = parseSsePayloads(await failRes.text());
    const errEvent = failEvents.find((e) => e.type === 'error');
    assert.ok(errEvent && errEvent.type === 'error');
    assert.match(errEvent.message, /high demand/i);
  });

  it('vercel.json configures Vite output, 60s function duration, and SPA fallback excluding /api/', () => {
    const vercelConfigPath = path.resolve(process.cwd(), 'vercel.json');
    assert.equal(fs.existsSync(vercelConfigPath), true);
    const config = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf8')) as {
      outputDirectory?: string;
      functions?: Record<string, { maxDuration?: number }>;
      rewrites?: Array<{ source: string; destination: string }>;
    };
    assert.equal(config.outputDirectory, 'dist');
    assert.ok((config.functions?.['api/plan/generate.ts']?.maxDuration ?? 0) >= 60);
    assert.ok(
      config.rewrites?.some(
        (r) => r.destination === '/index.html' && r.source.includes('(?!api/)')
      )
    );
  });
});
