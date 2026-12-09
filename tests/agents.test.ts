import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { orchestrateEventPlan, type StreamEvent, type StructuredJsonRunner } from '../server/agents.ts';
import type {
  DevilsAdvocateOutput,
  EventInput,
  MastermindOutput,
  WorkhorseOutput,
} from '../src/shared/types.ts';

const BASE_INPUT: EventInput = {
  eventType: 'College Hackathon & Tech Fest',
  eventDate: '2026-12-29',
  totalBudgetInr: 100000,
  guestCount: 200,
  additionalNotes: 'Auditorium booked internally, vegetarian refreshments.',
};

const MASTERMIND_FIXTURE: MastermindOutput = {
  eventTitle: 'CodePulse 2026 — Campus Hackathon',
  strategicBrief: 'Deliver a single-day 200-student coding fest within ₹1,00,000 while keeping 10% reserve.',
  venueAndScaleProfile: 'College Auditorium (250 capacity)',
  targetDurationHours: 9,
  recommendedStartTime: '08:00',
  recommendedEndTime: '17:00',
  keyAssumptions: ['Auditorium is free internally', 'Bulk campus catering at ₹250/head'],
  mandatoryMilestones: ['Setup', 'Opening', 'Hackathon', 'Lunch Break', 'Demos', 'Cleanup'],
  workStreams: [
    { streamName: 'Catering', objective: 'Meals & snacks', assignedDeliverables: ['Lunch boxes'], recommendedBudgetSharePercent: 45 },
    { streamName: 'AV & Stage', objective: 'Sound & projection', assignedDeliverables: ['PA & projector'], recommendedBudgetSharePercent: 25 },
    { streamName: 'Prizes & Kits', objective: 'Rewards & badges', assignedDeliverables: ['Trophies'], recommendedBudgetSharePercent: 20 },
  ],
  instructionsForWorkhorse: 'Keep total allocated INR between ₹85,000 and ₹92,000 with zero schedule overlaps.',
};

const CLEAN_WORKHORSE_FIXTURE: WorkhorseOutput = {
  overview: {
    summary: 'Full-day campus hackathon for 200 students with ₹90,000 allocated and ₹10,000 reserve.',
    theme: 'Ship Fast',
    venueRecommendation: 'College Main Auditorium',
    perGuestEstimateNote: '₹450/guest allocated.',
  },
  schedule: [
    { id: 's1', startTime: '08:00', endTime: '09:00', title: 'Hall Setup & Sound Check', category: 'setup', owner: 'AV Crew', description: 'Setup Wi-Fi and mics.' },
    { id: 's2', startTime: '09:00', endTime: '12:30', title: 'Opening & Coding Sprint', category: 'program', owner: 'Tech Lead', description: 'Teams build prototypes.' },
    { id: 's3', startTime: '12:30', endTime: '13:30', title: 'Lunch & Refreshments', category: 'break', owner: 'Hospitality', description: 'Bulk vegetarian lunch.' },
    { id: 's4', startTime: '13:30', endTime: '16:15', title: 'Jury Demos & Awards', category: 'program', owner: 'Jury Chair', description: 'Presentations and prizes.' },
    { id: 's5', startTime: '16:15', endTime: '17:00', title: 'Teardown & Venue Cleanup', category: 'cleanup', owner: 'Ops Lead', description: 'Clear hall and pack AV.' },
  ],
  budgetBreakdown: [
    { id: 'b1', category: 'Catering & Water', amountInr: 45000, rationale: '200 lunch + tea', priority: 'essential' },
    { id: 'b2', category: 'Sound & Projection', amountInr: 22000, rationale: 'PA & backup UPS', priority: 'essential' },
    { id: 'b3', category: 'Prizes & Certificates', amountInr: 16000, rationale: 'Track awards', priority: 'essential' },
    { id: 'b4', category: 'Signage & Housekeeping', amountInr: 7000, rationale: 'Standees & cleaning', priority: 'recommended' },
  ],
  checklist: [
    { id: 'c1', task: 'Obtain dean venue approval', category: 'Admin', priority: 'high', deadlineDaysBefore: 14, deadlineLabel: 'T-14 days', owner: 'Convener' },
    { id: 'c2', task: 'Confirm caterer advance', category: 'Catering', priority: 'high', deadlineDaysBefore: 10, deadlineLabel: 'T-10 days', owner: 'Hospitality' },
    { id: 'c3', task: 'Lock AV vendor booking', category: 'AV', priority: 'high', deadlineDaysBefore: 9, deadlineLabel: 'T-9 days', owner: 'Tech Lead' },
    { id: 'c4', task: 'Export team QR badges', category: 'Registrations', priority: 'medium', deadlineDaysBefore: 3, deadlineLabel: 'T-3 days', owner: 'Reg Team' },
    { id: 'c5', task: 'Perform T-1 day stage walkthrough', category: 'Ops', priority: 'high', deadlineDaysBefore: 1, deadlineLabel: 'T-1 day', owner: 'Ops Lead' },
  ],
  risks: [
    { id: 'r1', risk: 'Wi-Fi drop during demos', severity: 'high', likelihood: 'medium', mitigation: 'Provision backup 5G routers.' },
    { id: 'r2', risk: 'Power fluctuation', severity: 'high', likelihood: 'low', mitigation: 'Connect AV console to UPS.' },
    { id: 'r3', risk: 'Food queue bottleneck', severity: 'medium', likelihood: 'medium', mitigation: 'Run 3 parallel counters.' },
  ],
};

const FLAWED_WORKHORSE_FIXTURE: WorkhorseOutput = {
  ...CLEAN_WORKHORSE_FIXTURE,
  schedule: [
    { id: 's1', startTime: '08:00', endTime: '09:00', title: 'Hall Setup', category: 'setup', owner: 'AV Crew', description: 'Setup.' },
    { id: 's2', startTime: '09:00', endTime: '13:00', title: 'Coding Sprint', category: 'program', owner: 'Tech Lead', description: 'Sprint.' },
    { id: 's3', startTime: '12:30', endTime: '13:30', title: 'Lunch Break', category: 'break', owner: 'Hospitality', description: '30m overlap!' },
    { id: 's4', startTime: '13:30', endTime: '16:15', title: 'Demos', category: 'program', owner: 'Jury', description: 'Demos.' },
    { id: 's5', startTime: '16:15', endTime: '17:00', title: 'Cleanup', category: 'cleanup', owner: 'Ops', description: 'Cleanup.' },
  ],
  budgetBreakdown: [
    { id: 'b1', category: 'Catering', amountInr: 70000, rationale: 'Overspent catering', priority: 'essential' },
    { id: 'b2', category: 'AV Rig', amountInr: 35000, rationale: 'Overspent AV', priority: 'essential' },
    { id: 'b3', category: 'Prizes', amountInr: 15000, rationale: 'Prizes', priority: 'essential' },
  ],
};

const APPROVED_AUDIT_FIXTURE: DevilsAdvocateOutput = {
  approved: true,
  risk_level: 'low',
  summary: 'Plan is arithmetically valid, conflict-free, and well-prepared.',
  issues: [],
  corrections: [],
  strengths: ['10% contingency reserve maintained', 'Zero schedule overlaps'],
};

const REJECTED_AUDIT_FIXTURE: DevilsAdvocateOutput = {
  approved: false,
  risk_level: 'high',
  summary: 'Rejected: budget exceeds ₹1,00,000 by ₹20,000 and Lunch overlaps Coding Sprint by 30 minutes.',
  issues: [
    { id: 'i1', severity: 'critical', area: 'budget', description: 'Allocated ₹1,20,000 exceeds ₹1,00,000 ceiling.' },
    { id: 'i2', severity: 'critical', area: 'schedule', description: 'Lunch (12:30–13:30) overlaps Coding Sprint (09:00–13:00).' },
  ],
  corrections: [
    'Reduce catering and AV spend so total allocated budget stays near ₹90,000.',
    'End Coding Sprint at 12:30 so Lunch starts cleanly without overlap.',
  ],
  strengths: ['Includes setup and cleanup blocks'],
};

describe('Three-agent workflow orchestration (Mastermind -> Workhorse -> Devil\'s Advocate)', () => {
  it('executes 3 separate agent calls in order and verifies a clean plan on Round 0', async () => {
    const capturedCalls: Array<{ system: string; prompt: string }> = [];
    const emittedEvents: StreamEvent[] = [];

    const runner: StructuredJsonRunner = async <T>(opts: { systemInstruction: string; prompt: string }): Promise<T> => {
      capturedCalls.push({ system: opts.systemInstruction, prompt: opts.prompt });
      if (opts.systemInstruction.includes('AGENT 01 — MASTERMIND')) {
        return MASTERMIND_FIXTURE as T;
      }
      if (opts.systemInstruction.includes('AGENT 02 — WORKHORSE')) {
        return CLEAN_WORKHORSE_FIXTURE as T;
      }
      if (opts.systemInstruction.includes("AGENT 03 — DEVIL'S ADVOCATE")) {
        return APPROVED_AUDIT_FIXTURE as T;
      }
      throw new Error('Unexpected agent invocation');
    };

    const result = await orchestrateEventPlan(BASE_INPUT, (e) => emittedEvents.push(e), { generateJson: runner });

    // Exactly 3 distinct agent calls: Mastermind, Workhorse, Devil's Advocate
    assert.equal(capturedCalls.length, 3);
    assert.match(capturedCalls[0].system, /AGENT 01 — MASTERMIND/);
    assert.match(capturedCalls[1].system, /AGENT 02 — WORKHORSE/);
    assert.ok(capturedCalls[1].prompt.includes('CodePulse 2026'), 'Workhorse must receive Mastermind JSON');
    assert.match(capturedCalls[2].system, /AGENT 03 — DEVIL'S ADVOCATE/);
    assert.ok(capturedCalls[2].prompt.includes('ACTUAL WORKHORSE OUTPUT TO AUDIT'), 'Auditor must receive Workhorse output');

    assert.equal(result.finalStatus, 'VERIFIED');
    assert.equal(result.roundsExecuted, 0);
    assert.equal(result.finalAuditorOutput.approved, true);
    assert.equal(result.finalAuditorOutput.risk_level, 'low');
    assert.equal(result.programmaticValidation.allocatedTotalInr, 90000);
    assert.equal(result.programmaticValidation.remainingReserveInr, 10000);
    assert.equal(result.unresolvedIssues.length, 0);

    // Visible activity log covers all 4 roles (mastermind, workhorse, validator, devils_advocate)
    const loggedAgents = result.activityLog.map((e) => e.agent);
    assert.deepEqual(loggedAgents, ['mastermind', 'workhorse', 'validator', 'devils_advocate']);
    assert.ok(emittedEvents.some((e) => e.type === 'complete'));
  });

  it('sends corrections to Workhorse when rejected and rechecks with Devil\'s Advocate (Revision Round 1)', async () => {
    let workhorseCalls = 0;
    let auditorCalls = 0;
    let revisionPromptCaptured = '';

    const runner: StructuredJsonRunner = async <T>(opts: { systemInstruction: string; prompt: string }): Promise<T> => {
      if (opts.systemInstruction.includes('AGENT 01 — MASTERMIND')) {
        return MASTERMIND_FIXTURE as T;
      }
      if (opts.systemInstruction.includes('AGENT 02 — WORKHORSE')) {
        workhorseCalls++;
        if (workhorseCalls === 1) {
          return FLAWED_WORKHORSE_FIXTURE as T;
        }
        revisionPromptCaptured = opts.prompt;
        return CLEAN_WORKHORSE_FIXTURE as T;
      }
      if (opts.systemInstruction.includes("AGENT 03 — DEVIL'S ADVOCATE")) {
        auditorCalls++;
        return (auditorCalls === 1 ? REJECTED_AUDIT_FIXTURE : APPROVED_AUDIT_FIXTURE) as T;
      }
      throw new Error('Unexpected agent call');
    };

    const result = await orchestrateEventPlan(BASE_INPUT, () => {}, { generateJson: runner });

    assert.equal(workhorseCalls, 2);
    assert.equal(auditorCalls, 2);
    assert.equal(result.roundsExecuted, 1);
    assert.equal(result.revisionHistory.length, 2);
    assert.equal(result.revisionHistory[0].auditorOutput.approved, false);
    assert.equal(result.revisionHistory[1].auditorOutput.approved, true);
    assert.equal(result.finalStatus, 'VERIFIED');
    assert.ok(
      revisionPromptCaptured.includes('REVISION ROUND 1') &&
        revisionPromptCaptured.includes('Reduce catering and AV spend'),
      'Workhorse must receive explicit correction directives from Devil\'s Advocate'
    );
    assert.ok(
      result.activityLog.some((e) => e.agent === 'workhorse' && e.round === 1 && Boolean(e.corrected)),
      'Activity log must record what Workhorse corrected in Round 1'
    );
  });

  it('overrides false AI approval when independent deterministic validation detects critical errors', async () => {
    let workhorseCalls = 0;

    const runner: StructuredJsonRunner = async <T>(opts: { systemInstruction: string }): Promise<T> => {
      if (opts.systemInstruction.includes('AGENT 01 — MASTERMIND')) return MASTERMIND_FIXTURE as T;
      if (opts.systemInstruction.includes('AGENT 02 — WORKHORSE')) {
        workhorseCalls++;
        // Round 0 returns over-budget + overlapping draft; Round 1 returns clean plan
        return (workhorseCalls === 1 ? FLAWED_WORKHORSE_FIXTURE : CLEAN_WORKHORSE_FIXTURE) as T;
      }
      // Devil's Advocate mistakenly tries to approve even Round 0!
      return APPROVED_AUDIT_FIXTURE as T;
    };

    const result = await orchestrateEventPlan(BASE_INPUT, () => {}, { generateJson: runner });

    assert.equal(workhorseCalls, 2, 'Deterministic guard must force a revision even if AI tried to approve');
    assert.equal(result.revisionHistory[0].auditorOutput.approved, false);
    assert.equal(result.revisionHistory[0].auditorOutput.risk_level, 'high');
    assert.equal(result.roundsExecuted, 1);
    assert.equal(result.finalStatus, 'VERIFIED');
  });

  it('caps corrections at maximum 2 revision rounds and flags UNRESOLVED_ISSUES if defects remain', async () => {
    let workhorseCalls = 0;
    let auditorCalls = 0;

    const runner: StructuredJsonRunner = async <T>(opts: { systemInstruction: string }): Promise<T> => {
      if (opts.systemInstruction.includes('AGENT 01 — MASTERMIND')) return MASTERMIND_FIXTURE as T;
      if (opts.systemInstruction.includes('AGENT 02 — WORKHORSE')) {
        workhorseCalls++;
        return FLAWED_WORKHORSE_FIXTURE as T; // Persistently flawed across all rounds
      }
      auditorCalls++;
      return REJECTED_AUDIT_FIXTURE as T;
    };

    const result = await orchestrateEventPlan(BASE_INPUT, () => {}, { generateJson: runner });

    // Round 0 initial + Round 1 revision + Round 2 revision = 3 total passes
    assert.equal(workhorseCalls, 3);
    assert.equal(auditorCalls, 3);
    assert.equal(result.roundsExecuted, 2);
    assert.equal(result.maxRevisionRounds, 2);
    assert.equal(result.finalStatus, 'UNRESOLVED_ISSUES');
    assert.equal(result.finalAuditorOutput.approved, false);
    assert.ok(result.unresolvedIssues.length > 0, 'Unresolved critical issues must remain visible');
  });

  it('propagates upstream Gemini API errors instead of fabricating fallback outputs', async () => {
    const failingRunner: StructuredJsonRunner = async () => {
      throw new Error('Gemini API rate limit or quota was reached.');
    };

    await assert.rejects(
      () => orchestrateEventPlan(BASE_INPUT, () => {}, { generateJson: failingRunner }),
      /rate limit or quota/i
    );
  });
});
