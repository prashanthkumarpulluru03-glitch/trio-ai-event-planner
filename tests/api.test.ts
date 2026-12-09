import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { Server } from 'node:http';
import { createApiApp } from '../server.ts';
import { buildSampleEventPlan } from '../src/data/samplePlan.ts';
import type { StreamEvent } from '../server/agents.ts';

async function startTestServer(
  orchestrate?: Parameters<typeof createApiApp>[0]
): Promise<{ server: Server; baseUrl: string }> {
  const app = createApiApp(orchestrate);
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

function parseSsePayloads(rawText: string): StreamEvent[] {
  return rawText
    .split('\n\n')
    .flatMap((chunk) => chunk.split('\n'))
    .filter((line) => line.startsWith('data:'))
    .map((line) => JSON.parse(line.slice(5).trim()) as StreamEvent);
}

describe('Express API routes (/api/health, /api/plan/validate, /api/plan/generate)', () => {
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const started = await startTestServer({
      orchestrate: async (input, emit) => {
        if (input.eventType === 'TRIGGER_API_ERROR') {
          throw new Error('503 UNAVAILABLE: temporary spike');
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
    server = started.server;
    baseUrl = started.baseUrl;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('GET /api/health returns service status without exposing GEMINI_API_KEY value', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, true);
    assert.equal(body.service, 'trio-agentic-event-planner');
    assert.equal(typeof body.geminiConfigured, 'boolean');
    assert.equal('GEMINI_API_KEY' in body, false);
  });

  it('POST /api/plan/validate returns 400 when plan or input is missing', async () => {
    const res = await fetch(`${baseUrl}/api/plan/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /required/i);
  });

  it('POST /api/plan/validate detects budget limit breach and schedule overlap', async () => {
    const sample = buildSampleEventPlan();
    const flawedRound0 = sample.revisionHistory[0].workhorseOutput;
    const res = await fetch(`${baseUrl}/api/plan/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: flawedRound0, input: sample.input }),
    });
    assert.equal(res.status, 200);
    const report = (await res.json()) as { isValid: boolean; overlaps: unknown[]; remainingReserveInr: number };
    assert.equal(report.isValid, false);
    assert.equal(report.overlaps.length, 1);
    assert.ok(report.remainingReserveInr < 0);
  });

  it('POST /api/plan/generate returns 400 for empty inputs, negative budgets, and zero guests', async () => {
    const res = await fetch(`${baseUrl}/api/plan/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: '',
        eventDate: 'not-a-date',
        totalBudgetInr: -5000,
        guestCount: 0,
      }),
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string; errors: string[] };
    assert.equal(body.errors.length, 4);
  });

  it('POST /api/plan/generate streams valid SSE events ending with complete event', async () => {
    const res = await fetch(`${baseUrl}/api/plan/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'Annual Tech Symposium',
        eventDate: '2026-12-30',
        totalBudgetInr: 120000,
        guestCount: 150,
      }),
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/);
    const raw = await res.text();
    const events = parseSsePayloads(raw);
    assert.ok(events.some((e) => e.type === 'agent_status'));
    const completeEvent = events.find((e) => e.type === 'complete');
    assert.ok(completeEvent && completeEvent.type === 'complete');
    assert.equal(completeEvent.result.isSample, false);
    assert.equal(completeEvent.result.input.eventType, 'Annual Tech Symposium');
  });

  it('POST /api/plan/generate emits an SSE error event when Gemini API fails', async () => {
    const res = await fetch(`${baseUrl}/api/plan/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventType: 'TRIGGER_API_ERROR',
        eventDate: '2026-12-30',
        totalBudgetInr: 50000,
        guestCount: 50,
      }),
    });
    assert.equal(res.status, 200);
    const raw = await res.text();
    const events = parseSsePayloads(raw);
    const errEvent = events.find((e) => e.type === 'error');
    assert.ok(errEvent && errEvent.type === 'error');
    assert.match(errEvent.message, /temporarily experiencing high demand/i);
  });
});
