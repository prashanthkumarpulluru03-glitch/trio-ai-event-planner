import crypto from 'node:crypto';
import { ThinkingLevel, Type, type Schema } from '@google/genai';
import { generateStructuredJson, type StructuredJsonOptions } from './geminiClient.ts';

export type StructuredJsonRunner = <T>(options: StructuredJsonOptions) => Promise<T>;

export interface AgentOrchestratorDeps {
  generateJson?: StructuredJsonRunner;
}
import type {
  AgentActivityEntry,
  AgentCardStatus,
  AgentRole,
  AuditIssue,
  DevilsAdvocateOutput,
  EventInput,
  EventPlanResult,
  FinalAuditStatus,
  MastermindOutput,
  ProgrammaticValidationReport,
  RevisionRoundRecord,
  WorkhorseOutput,
} from '../src/shared/types.ts';
import { formatInr, validateEventPlanProgrammatically } from '../src/shared/validator.ts';

export type StreamEvent =
  | { type: 'agent_status'; agent: 'mastermind' | 'workhorse' | 'devils_advocate'; status: AgentCardStatus; message: string; round: number }
  | { type: 'log'; entry: AgentActivityEntry }
  | { type: 'mastermind_output'; output: MastermindOutput }
  | { type: 'workhorse_output'; round: number; output: WorkhorseOutput; validation: ProgrammaticValidationReport }
  | { type: 'auditor_output'; round: number; output: DevilsAdvocateOutput; combinedCriticalCount: number }
  | { type: 'complete'; result: EventPlanResult }
  | { type: 'error'; message: string };

const MASTERMIND_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    eventTitle: { type: Type.STRING, description: 'Clear, specific title for this event.' },
    strategicBrief: { type: Type.STRING, description: '2-3 sentence strategic direction tailored to the Indian context, guest count, and INR budget.' },
    venueAndScaleProfile: { type: Type.STRING, description: 'Appropriate venue tier and scale recommendation matching the INR budget and guest count.' },
    targetDurationHours: { type: Type.NUMBER, description: 'Total realistic event duration in hours including setup and cleanup.' },
    recommendedStartTime: { type: Type.STRING, description: '24-hour HH:MM start time for setup.' },
    recommendedEndTime: { type: Type.STRING, description: '24-hour HH:MM end time after cleanup.' },
    keyAssumptions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '4 to 6 explicit planning assumptions (venue availability, pricing tier in INR, volunteer/staff support, catering style).',
    },
    mandatoryMilestones: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Ordered list of mandatory schedule phases (must include setup, welcome/core sessions, breaks/refreshments, and cleanup).',
    },
    workStreams: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          streamName: { type: Type.STRING },
          objective: { type: Type.STRING },
          assignedDeliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedBudgetSharePercent: { type: Type.NUMBER },
        },
        required: ['streamName', 'objective', 'assignedDeliverables', 'recommendedBudgetSharePercent'],
      },
      description: '4 to 6 operational workstreams assigned to Workhorse.',
    },
    instructionsForWorkhorse: {
      type: Type.STRING,
      description: 'Concrete execution directive for Workhorse specifying INR ceiling, contingency reserve target (5-12%), non-overlapping HH:MM schedule rules, and checklist expectations.',
    },
  },
  required: [
    'eventTitle',
    'strategicBrief',
    'venueAndScaleProfile',
    'targetDurationHours',
    'recommendedStartTime',
    'recommendedEndTime',
    'keyAssumptions',
    'mandatoryMilestones',
    'workStreams',
    'instructionsForWorkhorse',
  ],
};

const WORKHORSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    overview: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        theme: { type: Type.STRING },
        venueRecommendation: { type: Type.STRING },
        perGuestEstimateNote: { type: Type.STRING },
      },
      required: ['summary', 'theme', 'venueRecommendation', 'perGuestEstimateNote'],
    },
    schedule: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          startTime: { type: Type.STRING, description: 'Strict 24-hour HH:MM format, e.g. 08:30' },
          endTime: { type: Type.STRING, description: 'Strict 24-hour HH:MM format, strictly after startTime' },
          title: { type: Type.STRING },
          category: { type: Type.STRING, enum: ['setup', 'program', 'break', 'logistics', 'cleanup'] },
          owner: { type: Type.STRING },
          description: { type: Type.STRING },
        },
        required: ['id', 'startTime', 'endTime', 'title', 'category', 'owner', 'description'],
      },
    },
    budgetBreakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: { type: Type.STRING },
          amountInr: { type: Type.INTEGER, description: 'Positive whole integer in INR. Sum of all items MUST be strictly less than or equal to totalBudgetInr (ideally 88%-94% so 6%-12% stays as unallocated reserve).' },
          rationale: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['essential', 'recommended', 'optional'] },
        },
        required: ['id', 'category', 'amountInr', 'rationale', 'priority'],
      },
    },
    checklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          task: { type: Type.STRING },
          category: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          deadlineDaysBefore: { type: Type.INTEGER, description: 'Non-negative integer days before event (0 = event day).' },
          deadlineLabel: { type: Type.STRING, description: 'Human readable deadline e.g. T-14 days or Event Morning' },
          owner: { type: Type.STRING },
        },
        required: ['id', 'task', 'category', 'priority', 'deadlineDaysBefore', 'deadlineLabel', 'owner'],
      },
    },
    risks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          risk: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          likelihood: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
          mitigation: { type: Type.STRING },
        },
        required: ['id', 'risk', 'severity', 'likelihood', 'mitigation'],
      },
    },
  },
  required: ['overview', 'schedule', 'budgetBreakdown', 'checklist', 'risks'],
};

const DEVILS_ADVOCATE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    approved: {
      type: Type.BOOLEAN,
      description: 'MUST be false if ANY critical defect exists (programmatic or audit). Set true ONLY when zero critical errors remain.',
    },
    risk_level: {
      type: Type.STRING,
      enum: ['low', 'medium', 'high'],
      description: 'Overall operational and financial risk level of the current draft.',
    },
    summary: {
      type: Type.STRING,
      description: 'Concise 2-3 sentence executive audit conclusion.',
    },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['critical', 'warning'] },
          area: { type: Type.STRING, enum: ['budget', 'schedule', 'checklist', 'risks', 'assumptions', 'completeness'] },
          description: { type: Type.STRING },
        },
        required: ['id', 'severity', 'area', 'description'],
      },
      description: 'All concrete budget mistakes, schedule conflicts, missing tasks, and unmitigated risks detected.',
    },
    corrections: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Actionable, specific correction directives to send back to Workhorse when approved is false (or advisory refinements).',
    },
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2 to 4 concrete things Workhorse executed well.',
    },
  },
  required: ['approved', 'risk_level', 'summary', 'issues', 'corrections', 'strengths'],
};

/**
 * AGENT 1 — MASTERMIND (Independent Gemini API Call)
 * Input: Event details
 * Output: Task breakdown, assumptions, workstreams, and structured instructions for Workhorse
 */
async function runMastermindAgent(
  input: EventInput,
  generateJson: StructuredJsonRunner = generateStructuredJson
): Promise<MastermindOutput> {
  const systemInstruction = `You are AGENT 01 — MASTERMIND, an elite event planning strategist specializing in Indian events (college fests, workshops, birthdays, community gatherings) priced realistically in INR.
Your job:
1. Analyze the user's event type, date, total INR budget, guest count, and optional notes.
2. Break the event into clear operational steps/workstreams and assign deliverables to Agent 02 (Workhorse).
3. Define explicit, realistic assumptions (realistic INR per-guest catering, venue tier, equipment, volunteer/crew staffing).
4. Define a realistic same-day timeline boundary (HH:MM 24-hour format) that ALWAYS includes pre-event setup, breaks/refreshments, and post-event cleanup.
5. Keep recommended workstream budget shares summing to 88%–94% so 6%–12% remains unallocated as a contingency reserve.
Return strictly valid JSON matching the schema.`;

  const prompt = `EVENT DETAILS:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Budget: ${formatInr(input.totalBudgetInr)} (${input.totalBudgetInr} INR)
- Guest Count: ${input.guestCount} guests (approx. ${formatInr(Math.round(input.totalBudgetInr / input.guestCount))} per guest)
${input.additionalNotes?.trim() ? `- Additional Notes: ${input.additionalNotes.trim()}` : ''}

Produce the structured task breakdown and instructions JSON for Agent 02 (Workhorse).`;

  return generateJson<MastermindOutput>({
    systemInstruction,
    prompt,
    schema: MASTERMIND_SCHEMA,
    thinkingLevel: ThinkingLevel.LOW,
  });
}

/**
 * AGENT 2 — WORKHORSE (Independent Gemini API Call)
 * Input: Event details + Mastermind JSON (+ Devil's Advocate corrections during revision rounds)
 * Output: Complete chronological schedule, INR budget breakdown, preparation checklist, and risk register
 */
async function runWorkhorseAgent(
  input: EventInput,
  mastermind: MastermindOutput,
  revisionContext?: {
    round: number;
    previousPlan: WorkhorseOutput;
    corrections: string[];
    programmaticIssues: AuditIssue[];
  },
  generateJson: StructuredJsonRunner = generateStructuredJson
): Promise<WorkhorseOutput> {
  const targetMaxSpend = Math.floor(input.totalBudgetInr * 0.93);
  const systemInstruction = `You are AGENT 02 — WORKHORSE, a precision event execution planner.
Your job is to create a complete, execution-ready event plan in INR from Mastermind's structured JSON instructions${revisionContext ? ' and regenerate the plan resolving EVERY correction directive returned by Devil\'s Advocate and the deterministic validator' : ''}.

HARD RULES (verified deterministically in code immediately after your response):
1. BUDGET: Every budgetBreakdown item must have a positive integer amountInr (> 0). The sum of all amountInr MUST NEVER exceed ${input.totalBudgetInr} INR. Target total spend between ${Math.floor(input.totalBudgetInr * 0.85)} INR and ${targetMaxSpend} INR so 7%–15% remains unallocated as contingency reserve (do NOT include a "Contingency" or "Reserve" row inside budgetBreakdown).
2. SCHEDULE: Strictly ascending chronological order. Strict 24-hour "HH:MM" format. ZERO overlapping times (each startTime >= previous endTime). Every endTime > startTime on the same day (<= "23:55").
3. MANDATORY BLOCKS: Include at least one "setup" block at the start, at least one "break" block (refreshments/lunch/buffer), and at least one "cleanup" block at the end. Keep durations realistic (15 to 180 minutes).
4. CHECKLIST: 8 to 12 concrete preparation tasks with non-negative deadlineDaysBefore (0 = event day), human-readable deadlineLabel, priority, and owner.
5. RISKS: 4 to 6 specific operational risks with severity, likelihood, and actionable mitigations.
Return strictly valid JSON matching the schema.`;

  let prompt = `EVENT DETAILS:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Budget Ceiling: ${input.totalBudgetInr} INR (${formatInr(input.totalBudgetInr)})
- Guest Count: ${input.guestCount}
${input.additionalNotes?.trim() ? `- Additional Notes: ${input.additionalNotes.trim()}` : ''}

MASTERMIND JSON BLUEPRINT & INSTRUCTIONS:
${JSON.stringify(mastermind, null, 2)}`;

  if (revisionContext) {
    prompt += `

REVISION ROUND ${revisionContext.round} — CORRECTIONS FROM DEVIL'S ADVOCATE & DETERMINISTIC VALIDATOR:
Your previous draft was NOT approved (approved = false). Fix EVERY item below cleanly without breaking valid sections.

CORRECTION DIRECTIVES:
${JSON.stringify(revisionContext.corrections, null, 2)}

PROGRAMMATIC VALIDATION DEFECTS:
${JSON.stringify(revisionContext.programmaticIssues, null, 2)}

PREVIOUS WORKHORSE OUTPUT TO REGENERATE:
${JSON.stringify(revisionContext.previousPlan, null, 2)}

Verify your INR totals and every HH:MM boundary before responding.`;
  } else {
    prompt += `

Create the initial execution plan (Round 0) based on Mastermind's JSON instructions.`;
  }

  return generateJson<WorkhorseOutput>({
    systemInstruction,
    prompt,
    schema: WORKHORSE_SCHEMA,
    thinkingLevel: ThinkingLevel.LOW,
  });
}

/**
 * AGENT 3 — DEVIL'S ADVOCATE (Independent Gemini API Call)
 * Input: Event details + actual Workhorse output + deterministic validation report
 * Output: Structured audit { approved, risk_level, summary, issues, corrections, strengths }
 */
async function runDevilsAdvocateAgent(
  input: EventInput,
  mastermind: MastermindOutput,
  workhorse: WorkhorseOutput,
  programmaticReport: ProgrammaticValidationReport,
  round: number,
  generateJson: StructuredJsonRunner = generateStructuredJson
): Promise<DevilsAdvocateOutput> {
  const systemInstruction = `You are AGENT 03 — DEVIL'S ADVOCATE, an independent, skeptical event quality auditor.
You inspect Workhorse's ACTUAL output alongside the independent deterministic JavaScript validation report.

Audit criteria:
1. Deterministic failures: If the programmatic validator reports ANY critical errors (budget exceeded, negative/zero allocation, time overlaps, out-of-order schedule, missing setup/breaks/cleanup, missing fields), you MUST set approved = false, risk_level = "high", and list clear corrections.
2. Real-world Indian INR budget sanity: Check whether catering, venue, AV, and logistics allocations are realistic for ${input.guestCount} guests within ${formatInr(input.totalBudgetInr)}.
3. Schedule conflicts & pacing: Check unrealistic durations (e.g., 10-minute setup for 300 guests, 4-hour unbroken session, tight stage changeovers).
4. Missing preparation tasks: Check essential pre-event prep (permissions/approvals, vendor deposits, AV/power test, medical/safety readiness, RSVP cutoff).
5. Operational risks & weak assumptions: Identify unaddressed failure modes or unsupported assumptions.

CALIBRATION:
- Do NOT fake approval or rubber-stamp flawed plans.
- Do NOT fabricate nitpicks as critical errors if the plan is genuinely valid, arithmetically sound, conflict-free, and realistic.
- Set approved = true ONLY when zero critical issues remain (both programmatic and audit).
- Always populate risk_level honestly ("low", "medium", or "high").
- Whenever approved = false, populate corrections[] with concrete, numbered fix instructions for Workhorse.
Return strictly valid JSON matching the schema.`;

  const prompt = `AUDIT PASS: ${round === 0 ? 'Initial Draft Audit (Round 0)' : `Post-Revision Audit (Revision Round ${round})`}

EVENT DETAILS:
- Event Type: ${input.eventType}
- Event Date: ${input.eventDate}
- Total Budget: ${input.totalBudgetInr} INR (${formatInr(input.totalBudgetInr)})
- Guest Count: ${input.guestCount} (${formatInr(Math.round(input.totalBudgetInr / input.guestCount))}/guest)
${input.additionalNotes?.trim() ? `- Additional Notes: ${input.additionalNotes.trim()}` : ''}

MASTERMIND ASSUMPTIONS:
${JSON.stringify(mastermind.keyAssumptions, null, 2)}

INDEPENDENT DETERMINISTIC JAVASCRIPT VALIDATION REPORT (100% AUTHORITATIVE):
${JSON.stringify(
  {
    isValid: programmaticReport.isValid,
    totalBudgetInr: programmaticReport.totalBudgetInr,
    allocatedTotalInr: programmaticReport.allocatedTotalInr,
    remainingReserveInr: programmaticReport.remainingReserveInr,
    allocatedPercent: programmaticReport.allocatedPercent,
    reservePercent: programmaticReport.reservePercent,
    perGuestAllocatedInr: programmaticReport.perGuestAllocatedInr,
    scheduleDurationMinutes: programmaticReport.scheduleDurationMinutes,
    chronologicalOrderValid: programmaticReport.chronologicalOrderValid,
    overlaps: programmaticReport.overlaps,
    hasSetupBlock: programmaticReport.hasSetupBlock,
    hasBreakBlock: programmaticReport.hasBreakBlock,
    hasCleanupBlock: programmaticReport.hasCleanupBlock,
    criticalErrors: programmaticReport.criticalErrors,
    warnings: programmaticReport.warnings,
  },
  null,
  2
)}

ACTUAL WORKHORSE OUTPUT TO AUDIT:
${JSON.stringify(workhorse, null, 2)}

Return the structured audit JSON with approved, risk_level, summary, issues, corrections, and strengths.`;

  return generateJson<DevilsAdvocateOutput>({
    systemInstruction,
    prompt,
    schema: DEVILS_ADVOCATE_SCHEMA,
    thinkingLevel: ThinkingLevel.LOW,
  });
}

function makeLogEntry(
  agent: AgentRole,
  round: number,
  title: string,
  received: string,
  generated: string,
  outcome: 'info' | 'success' | 'warning' | 'error',
  extra?: { corrected?: string; durationMs?: number }
): AgentActivityEntry {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    agent,
    round,
    title,
    received,
    generated,
    corrected: extra?.corrected,
    durationMs: extra?.durationMs,
    outcome,
  };
}

function mergeIssues(
  programmaticReport: ProgrammaticValidationReport,
  auditorOutput: DevilsAdvocateOutput
): { critical: AuditIssue[]; warnings: AuditIssue[] } {
  const corrections = auditorOutput.corrections || [];
  const auditorIssues: AuditIssue[] = (auditorOutput.issues || []).map((issue, idx) => ({
    id: issue.id || `audit-${idx + 1}`,
    severity: issue.severity,
    area: issue.area,
    description: issue.description,
    correctionInstruction: corrections[idx] || corrections[0] || 'Review and revise this section according to audit findings.',
    source: 'auditor' as const,
  }));

  const critical = [
    ...programmaticReport.criticalErrors,
    ...auditorIssues.filter((i) => i.severity === 'critical'),
  ];
  const warnings = [
    ...programmaticReport.warnings,
    ...auditorIssues.filter((i) => i.severity === 'warning'),
  ];
  return { critical, warnings };
}

export async function orchestrateEventPlan(
  input: EventInput,
  emit: (event: StreamEvent) => void,
  deps?: AgentOrchestratorDeps
): Promise<EventPlanResult> {
  const generateJson = deps?.generateJson ?? generateStructuredJson;
  const MAX_REVISION_ROUNDS = 2;
  const activityLog: AgentActivityEntry[] = [];
  const revisionHistory: RevisionRoundRecord[] = [];

  const pushLog = (
    agent: AgentRole,
    round: number,
    title: string,
    received: string,
    generated: string,
    outcome: 'info' | 'success' | 'warning' | 'error',
    extra?: { corrected?: string; durationMs?: number }
  ) => {
    const entry = makeLogEntry(agent, round, title, received, generated, outcome, extra);
    activityLog.push(entry);
    emit({ type: 'log', entry });
  };

  // =========================================================================
  // CALL 1 — AGENT 01: MASTERMIND (Independent Gemini API Call)
  // =========================================================================
  emit({
    type: 'agent_status',
    agent: 'mastermind',
    status: 'working',
    message: 'Analyzing event brief, budget ceiling, and workstreams...',
    round: 0,
  });

  const mmStart = Date.now();
  const mastermind = await runMastermindAgent(input, generateJson);
  const mmDuration = Date.now() - mmStart;

  emit({ type: 'mastermind_output', output: mastermind });
  emit({
    type: 'agent_status',
    agent: 'mastermind',
    status: 'completed',
    message: `${mastermind.workStreams.length} workstreams & strategy dispatched (${(mmDuration / 1000).toFixed(1)}s)`,
    round: 0,
  });
  pushLog(
    'mastermind',
    0,
    'Strategic breakdown & Workhorse directive generated',
    `Event: "${input.eventType}" · Date: ${input.eventDate} · Budget: ${formatInr(input.totalBudgetInr)} · Guests: ${input.guestCount}`,
    `Blueprint "${mastermind.eventTitle}" (${mastermind.recommendedStartTime}–${mastermind.recommendedEndTime}) with ${mastermind.workStreams.length} workstreams, ${mastermind.keyAssumptions.length} assumptions, and execution instructions.`,
    'success',
    { durationMs: mmDuration }
  );

  // =========================================================================
  // CALLS 2..N — WORKHORSE + DETERMINISTIC VALIDATOR + DEVIL'S ADVOCATE
  // Round 0 = initial draft; up to 2 revision rounds (Round 1, Round 2)
  // =========================================================================
  let currentWorkhorse!: WorkhorseOutput;
  let currentValidation!: ProgrammaticValidationReport;
  let currentAuditor!: DevilsAdvocateOutput;
  let currentMerged!: { critical: AuditIssue[]; warnings: AuditIssue[] };
  let roundsExecuted = 0;

  for (let round = 0; round <= MAX_REVISION_ROUNDS; round++) {
    roundsExecuted = round;

    // --- AGENT 02: WORKHORSE (Independent Gemini API Call) ---
    const whStart = Date.now();
    if (round === 0) {
      emit({
        type: 'agent_status',
        agent: 'workhorse',
        status: 'working',
        message: 'Creating chronological schedule, INR budget & preparation checklist...',
        round,
      });
      currentWorkhorse = await runWorkhorseAgent(input, mastermind, undefined, generateJson);
    } else {
      const correctionDirectives = [
        ...(currentAuditor.corrections || []),
        ...currentValidation.criticalErrors.map((e) => e.correctionInstruction),
      ];
      emit({
        type: 'agent_status',
        agent: 'workhorse',
        status: 'revising',
        message: `Revision Round ${round}/${MAX_REVISION_ROUNDS}: regenerating from ${correctionDirectives.length} correction(s)...`,
        round,
      });
      currentWorkhorse = await runWorkhorseAgent(
        input,
        mastermind,
        {
          round,
          previousPlan: currentWorkhorse,
          corrections: correctionDirectives,
          programmaticIssues: [...currentValidation.criticalErrors, ...currentValidation.warnings],
        },
        generateJson
      );
    }
    const whDuration = Date.now() - whStart;

    // --- INDEPENDENT DETERMINISTIC JAVASCRIPT VALIDATION ---
    const valStart = Date.now();
    currentValidation = validateEventPlanProgrammatically(currentWorkhorse, input);
    const valDuration = Date.now() - valStart;

    emit({
      type: 'workhorse_output',
      round,
      output: currentWorkhorse,
      validation: currentValidation,
    });

    if (round === 0) {
      pushLog(
        'workhorse',
        round,
        'Initial schedule, INR budget & checklist drafted',
        `Event details + Mastermind JSON (${mastermind.workStreams.length} workstreams, ceiling ${formatInr(input.totalBudgetInr)})`,
        `${currentWorkhorse.schedule.length} schedule blocks, ${currentWorkhorse.budgetBreakdown.length} INR budget categories (${formatInr(currentValidation.allocatedTotalInr)} total), ${currentWorkhorse.checklist.length} tasks, ${currentWorkhorse.risks.length} risks.`,
        'info',
        { durationMs: whDuration }
      );
    } else {
      const appliedSummary = (currentAuditor.corrections || []).slice(0, 3).join(' | ') || 'Resolved flagged programmatic and audit defects.';
      pushLog(
        'workhorse',
        round,
        `Regenerated event plan (Revision Round ${round})`,
        `Previous draft + ${currentMerged.critical.length} critical issue(s) and ${(currentAuditor.corrections || []).length} correction directive(s) from Devil's Advocate`,
        `Updated to ${currentWorkhorse.schedule.length} blocks and ${formatInr(currentValidation.allocatedTotalInr)} allocated (${formatInr(currentValidation.remainingReserveInr)} reserve).`,
        'warning',
        { corrected: appliedSummary, durationMs: whDuration }
      );
    }

    pushLog(
      'validator',
      round,
      currentValidation.isValid ? 'Deterministic validation passed' : 'Deterministic validation flagged errors',
      `Raw Workhorse JSON (${currentWorkhorse.budgetBreakdown.length} budget lines, ${currentWorkhorse.schedule.length} schedule blocks)`,
      `JS-computed spend: ${formatInr(currentValidation.allocatedTotalInr)} / ${formatInr(input.totalBudgetInr)} (${currentValidation.allocatedPercent}%) · Reserve: ${formatInr(currentValidation.remainingReserveInr)} · Overlaps: ${currentValidation.overlaps.length} · Critical defects: ${currentValidation.criticalErrors.length}.`,
      currentValidation.isValid ? 'success' : 'error',
      {
        corrected:
          currentValidation.criticalErrors.length > 0
            ? currentValidation.criticalErrors.map((e) => e.description).join(' | ')
            : undefined,
        durationMs: valDuration,
      }
    );

    emit({
      type: 'agent_status',
      agent: 'workhorse',
      status: 'completed',
      message:
        round === 0
          ? `Draft ready · ${formatInr(currentValidation.allocatedTotalInr)} allocated (${(whDuration / 1000).toFixed(1)}s)`
          : `Revision ${round} ready · ${formatInr(currentValidation.allocatedTotalInr)} allocated (${(whDuration / 1000).toFixed(1)}s)`,
      round,
    });

    // --- AGENT 03: DEVIL'S ADVOCATE (Independent Gemini API Call) ---
    emit({
      type: 'agent_status',
      agent: 'devils_advocate',
      status: 'working',
      message:
        round === 0
          ? 'Auditing budget realism, schedule conflicts, missing tasks & risks...'
          : `Re-auditing Revision ${round} output against all constraints...`,
      round,
    });

    const daStart = Date.now();
    currentAuditor = await runDevilsAdvocateAgent(
      input,
      mastermind,
      currentWorkhorse,
      currentValidation,
      round,
      generateJson
    );
    const daDuration = Date.now() - daStart;
    currentMerged = mergeIssues(currentValidation, currentAuditor);

    // Deterministic guard: NEVER allow fake approval if any critical error exists
    if (currentMerged.critical.length > 0) {
      currentAuditor = {
        ...currentAuditor,
        approved: false,
        risk_level: currentValidation.criticalErrors.length > 0 ? 'high' : currentAuditor.risk_level,
      };
    }

    revisionHistory.push({
      round,
      workhorseOutput: currentWorkhorse,
      programmaticReport: currentValidation,
      auditorOutput: currentAuditor,
      combinedCriticalCount: currentMerged.critical.length,
      combinedWarningCount: currentMerged.warnings.length,
    });

    emit({
      type: 'auditor_output',
      round,
      output: currentAuditor,
      combinedCriticalCount: currentMerged.critical.length,
    });

    const isApproved = currentAuditor.approved === true && currentMerged.critical.length === 0;

    if (isApproved) {
      emit({
        type: 'agent_status',
        agent: 'devils_advocate',
        status: 'verified',
        message: `Approved · Risk: ${currentAuditor.risk_level.toUpperCase()}${round > 0 ? ` (after Revision ${round})` : ''}`,
        round,
      });
      pushLog(
        'devils_advocate',
        round,
        'Audit approved — zero critical errors',
        `Actual Workhorse Round ${round} output + deterministic JS report (${currentValidation.criticalErrors.length} programmatic errors)`,
        `approved: true · risk_level: ${currentAuditor.risk_level} · ${currentAuditor.summary}`,
        'success',
        { durationMs: daDuration }
      );
      break;
    }

    const correctionsPreview =
      (currentAuditor.corrections || []).slice(0, 3).join(' | ') ||
      currentMerged.critical.map((c) => c.correctionInstruction).slice(0, 3).join(' | ');

    if (round < MAX_REVISION_ROUNDS) {
      emit({
        type: 'agent_status',
        agent: 'devils_advocate',
        status: 'rejected',
        message: `Rejected · Risk: ${currentAuditor.risk_level.toUpperCase()} · Sending ${currentAuditor.corrections.length || currentMerged.critical.length} correction(s) back`,
        round,
      });
      pushLog(
        'devils_advocate',
        round,
        `Rejected draft — requesting Revision ${round + 1}`,
        `Actual Workhorse Round ${round} output + deterministic JS report`,
        `approved: false · risk_level: ${currentAuditor.risk_level} · Found ${currentMerged.critical.length} critical issue(s) and ${currentMerged.warnings.length} warning(s).`,
        'error',
        { corrected: correctionsPreview, durationMs: daDuration }
      );
    } else {
      emit({
        type: 'agent_status',
        agent: 'devils_advocate',
        status: 'unresolved',
        message: `Unapproved after ${MAX_REVISION_ROUNDS} revisions · ${currentMerged.critical.length} critical issue(s) remain`,
        round,
      });
      pushLog(
        'devils_advocate',
        round,
        'Max revision limit reached — plan unverified',
        `Actual Workhorse Revision ${round} output + deterministic JS report`,
        `approved: false · risk_level: ${currentAuditor.risk_level} · ${currentMerged.critical.length} critical issue(s) remain unresolved.`,
        'error',
        { corrected: correctionsPreview, durationMs: daDuration }
      );
    }
  }

  let finalStatus: FinalAuditStatus;
  if (currentMerged.critical.length > 0 || !currentAuditor.approved) {
    finalStatus = 'UNRESOLVED_ISSUES';
  } else if (currentMerged.warnings.length > 0) {
    finalStatus = 'VERIFIED_WITH_WARNINGS';
  } else {
    finalStatus = 'VERIFIED';
  }

  const result: EventPlanResult = {
    planId: `plan-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    isSample: false,
    input,
    mastermind,
    workhorse: currentWorkhorse,
    programmaticValidation: currentValidation,
    finalAuditorOutput: currentAuditor,
    revisionHistory,
    roundsExecuted,
    maxRevisionRounds: MAX_REVISION_ROUNDS,
    finalStatus,
    unresolvedIssues: currentMerged.critical,
    allWarnings: currentMerged.warnings,
    activityLog,
  };

  emit({ type: 'complete', result });
  return result;
}
