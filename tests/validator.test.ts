import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildSampleEventPlan } from '../src/data/samplePlan.ts';
import type { EventInput, WorkhorseOutput } from '../src/shared/types.ts';
import {
  formatInr,
  formatMinutesAsDuration,
  parseTimeToMinutes,
  validateEventInput,
  validateEventPlanProgrammatically,
} from '../src/shared/validator.ts';

function makeValidInput(overrides?: Partial<EventInput>): EventInput {
  return {
    eventType: 'College Tech Workshop',
    eventDate: '2026-12-28',
    totalBudgetInr: 50000,
    guestCount: 100,
    additionalNotes: 'Campus seminar hall with vegetarian snacks',
    ...overrides,
  };
}

function makeValidWorkhorseOutput(overrides?: Partial<WorkhorseOutput>): WorkhorseOutput {
  return {
    overview: {
      summary: 'A full-day hands-on engineering workshop for 100 students within ₹50,000.',
      theme: 'Build Real Systems',
      venueRecommendation: 'College Seminar Hall A',
      perGuestEstimateNote: '₹450 allocated per guest with ₹5,000 contingency reserve.',
    },
    schedule: [
      {
        id: 's1',
        startTime: '08:30',
        endTime: '09:30',
        title: 'Venue Setup & AV Check',
        category: 'setup',
        owner: 'AV Team',
        description: 'Test projector, wireless microphones, and registration desk.',
      },
      {
        id: 's2',
        startTime: '09:30',
        endTime: '12:00',
        title: 'Morning Technical Lab',
        category: 'program',
        owner: 'Workshop Lead',
        description: 'Interactive coding and architecture walkthrough.',
      },
      {
        id: 's3',
        startTime: '12:00',
        endTime: '13:00',
        title: 'Lunch & Refreshment Break',
        category: 'break',
        owner: 'Hospitality Lead',
        description: 'Vegetarian meal boxes and hydration counter.',
      },
      {
        id: 's4',
        startTime: '13:00',
        endTime: '15:30',
        title: 'Team Prototype Sprint & Demos',
        category: 'program',
        owner: 'Mentors',
        description: 'Guided team exercises followed by live lightning demos.',
      },
      {
        id: 's5',
        startTime: '15:30',
        endTime: '16:15',
        title: 'Venue Teardown & Cleanup',
        category: 'cleanup',
        owner: 'Operations Team',
        description: 'Pack AV gear, clear waste, and complete hall handover.',
      },
    ],
    budgetBreakdown: [
      { id: 'b1', category: 'Catering & Water (100 pax)', amountInr: 22000, rationale: 'Lunch boxes and evening tea.', priority: 'essential' },
      { id: 'b2', category: 'Audio-Visual & Projector Rig', amountInr: 12000, rationale: 'PA, 2 mics, and backup UPS.', priority: 'essential' },
      { id: 'b3', category: 'Print Kits, Badges & Certificates', amountInr: 7000, rationale: 'Attendee kits and lanyards.', priority: 'recommended' },
      { id: 'b4', category: 'Housekeeping & Volunteer Logistics', amountInr: 4000, rationale: 'Cleaning and transport.', priority: 'essential' },
    ],
    checklist: [
      { id: 'c1', task: 'Confirm seminar hall booking', category: 'Venue', priority: 'high', deadlineDaysBefore: 14, deadlineLabel: 'T-14 days', owner: 'Convener' },
      { id: 'c2', task: 'Lock catering vendor PO', category: 'Catering', priority: 'high', deadlineDaysBefore: 10, deadlineLabel: 'T-10 days', owner: 'Hospitality' },
      { id: 'c3', task: 'Book AV and sound technician', category: 'AV', priority: 'high', deadlineDaysBefore: 9, deadlineLabel: 'T-9 days', owner: 'Tech Lead' },
      { id: 'c4', task: 'Print attendee badges and certificates', category: 'Design', priority: 'medium', deadlineDaysBefore: 4, deadlineLabel: 'T-4 days', owner: 'Design' },
      { id: 'c5', task: 'Run day-before projector and Wi-Fi check', category: 'Tech', priority: 'high', deadlineDaysBefore: 1, deadlineLabel: 'T-1 day', owner: 'AV Team' },
    ],
    risks: [
      { id: 'r1', risk: 'Campus Wi-Fi congestion', severity: 'high', likelihood: 'medium', mitigation: 'Pre-cache dependencies on local USB drives.' },
      { id: 'r2', risk: 'Catering delivery delay', severity: 'medium', likelihood: 'medium', mitigation: 'Schedule delivery 45 min ahead of lunch.' },
      { id: 'r3', risk: 'Projector cable incompatibility', severity: 'low', likelihood: 'medium', mitigation: 'Keep HDMI, USB-C, and VGA adapters on standby.' },
    ],
    ...overrides,
  };
}

describe('User input validation (validateEventInput)', () => {
  it('accepts a valid event input payload', () => {
    const errors = validateEventInput(makeValidInput());
    assert.deepEqual(errors, []);
  });

  it('rejects missing and overly short event types and missing dates', () => {
    const errors = validateEventInput({
      eventType: '  ',
      eventDate: '',
      totalBudgetInr: 25000,
      guestCount: 50,
    });
    assert.equal(errors.length, 2);
    assert.match(errors[0], /at least 3 characters/i);
    assert.match(errors[1], /valid event date/i);
  });

  it('rejects negative budgets, zero budgets, and budgets under ₹1,000 INR', () => {
    for (const badBudget of [-5000, -1, 0, 500, Number.NaN]) {
      const errors = validateEventInput(makeValidInput({ totalBudgetInr: badBudget }));
      assert.ok(errors.some((e) => /at least ₹1,000/i.test(e)), `Expected error for budget=${badBudget}`);
    }
  });

  it('rejects zero guests, negative guests, and fractional guest counts', () => {
    for (const badGuests of [0, -10, 4, 12.5, Number.NaN]) {
      const errors = validateEventInput(makeValidInput({ guestCount: badGuests }));
      assert.ok(errors.some((e) => /whole number of at least 5/i.test(e)), `Expected error for guests=${badGuests}`);
    }
  });

  it('rejects budgets exceeding ceiling and guests above upper bound', () => {
    const errors = validateEventInput(
      makeValidInput({ totalBudgetInr: 200_000_000, guestCount: 60_000 })
    );
    assert.equal(errors.length, 2);
  });
});

describe('Independent deterministic plan validation (validateEventPlanProgrammatically)', () => {
  it('validates a clean event plan and independently computes INR totals, shares, and reserve', () => {
    const input = makeValidInput({ totalBudgetInr: 50000, guestCount: 100 });
    const plan = makeValidWorkhorseOutput();
    const report = validateEventPlanProgrammatically(plan, input);

    assert.equal(report.isValid, true);
    assert.equal(report.criticalErrors.length, 0);
    assert.equal(report.allocatedTotalInr, 45000);
    assert.equal(report.remainingReserveInr, 5000);
    assert.equal(report.allocatedPercent, 90);
    assert.equal(report.reservePercent, 10);
    assert.equal(report.perGuestBudgetInr, 500);
    assert.equal(report.perGuestAllocatedInr, 450);
    assert.equal(report.overlaps.length, 0);
    assert.equal(report.chronologicalOrderValid, true);
    assert.equal(report.hasSetupBlock, true);
    assert.equal(report.hasBreakBlock, true);
    assert.equal(report.hasCleanupBlock, true);
    assert.equal(report.scheduleDurationMinutes, 465); // 08:30 to 16:15
    assert.equal(report.computedBudgetRows[0].computedPercentOfTotal, 44);
  });

  it('flags budget limit violations when allocated spend exceeds user budget', () => {
    const input = makeValidInput({ totalBudgetInr: 40000 });
    const plan = makeValidWorkhorseOutput(); // allocates 45,000
    const report = validateEventPlanProgrammatically(plan, input);

    assert.equal(report.isValid, false);
    assert.equal(report.allocatedTotalInr, 45000);
    assert.equal(report.remainingReserveInr, -5000);
    assert.ok(report.criticalErrors.some((e) => e.id === 'prog-budget-exceeded'));
  });

  it('flags negative or zero budget line items as critical errors', () => {
    const plan = makeValidWorkhorseOutput({
      budgetBreakdown: [
        { id: 'b1', category: 'Catering', amountInr: 20000, rationale: 'Food', priority: 'essential' },
        { id: 'b2', category: 'Invalid Discount', amountInr: -2500, rationale: 'Negative', priority: 'optional' },
        { id: 'b3', category: 'Zero Line', amountInr: 0, rationale: 'Zero', priority: 'optional' },
      ],
    });
    const report = validateEventPlanProgrammatically(plan, makeValidInput());

    assert.equal(report.isValid, false);
    const badAmountErrors = report.criticalErrors.filter((e) => e.id.startsWith('prog-budget-invalid-amt'));
    assert.equal(badAmountErrors.length, 2);
  });

  it('detects schedule time overlaps with exact overlap duration and out-of-order entries', () => {
    const plan = makeValidWorkhorseOutput({
      schedule: [
        { id: 's1', startTime: '08:30', endTime: '09:30', title: 'Setup', category: 'setup', owner: 'AV', description: 'Prep' },
        { id: 's2', startTime: '09:30', endTime: '12:00', title: 'Keynote & Lab', category: 'program', owner: 'Lead', description: 'Session' },
        { id: 's3', startTime: '11:30', endTime: '12:30', title: 'Lunch Break', category: 'break', owner: 'Caterer', description: 'Overlaps by 30 min' },
        { id: 's4', startTime: '11:00', endTime: '11:20', title: 'Out of Order Slot', category: 'logistics', owner: 'Ops', description: 'Starts before previous' },
        { id: 's5', startTime: '12:30', endTime: '13:30', title: 'Cleanup', category: 'cleanup', owner: 'Ops', description: 'Wrap up' },
      ],
    });

    const report = validateEventPlanProgrammatically(plan, makeValidInput());
    assert.equal(report.isValid, false);
    assert.equal(report.chronologicalOrderValid, false);
    assert.ok(report.overlaps.length >= 2);
    assert.ok(
      report.overlaps.some(
        (o) =>
          o.firstTitle === 'Keynote & Lab' &&
          o.secondTitle === 'Lunch Break' &&
          o.overlapMinutes === 30
      )
    );
    assert.ok(report.criticalErrors.some((e) => e.id.startsWith('prog-overlap-')));
    assert.ok(report.criticalErrors.some((e) => e.id.startsWith('prog-order-')));
  });

  it('flags missing setup, break (for >= 3h events), cleanup, checklist tasks, and risks', () => {
    const plan = makeValidWorkhorseOutput({
      schedule: [
        { id: 's1', startTime: '09:00', endTime: '11:00', title: 'Opening Talk', category: 'program', owner: 'Host', description: 'Talk 1' },
        { id: 's2', startTime: '11:00', endTime: '13:00', title: 'Panel Discussion', category: 'program', owner: 'Host', description: 'Talk 2' },
        { id: 's3', startTime: '13:00', endTime: '15:00', title: 'Closing Session', category: 'program', owner: 'Host', description: 'Talk 3' },
        { id: 's4', startTime: '15:00', endTime: '16:00', title: 'Awards', category: 'program', owner: 'Host', description: 'Talk 4' },
      ],
      checklist: [
        { id: 'c1', task: 'Only one task', category: 'Ops', priority: 'high', deadlineDaysBefore: 5, deadlineLabel: 'T-5', owner: 'Host' },
      ],
      risks: [
        { id: 'r1', risk: 'Only one risk', severity: 'low', likelihood: 'low', mitigation: 'Handle it' },
      ],
    });

    const report = validateEventPlanProgrammatically(plan, makeValidInput());
    assert.equal(report.isValid, false);
    assert.equal(report.hasSetupBlock, false);
    assert.equal(report.hasBreakBlock, false);
    assert.equal(report.hasCleanupBlock, false);

    const errorIds = new Set(report.criticalErrors.map((e) => e.id));
    assert.ok(errorIds.has('prog-missing-setup'));
    assert.ok(errorIds.has('prog-missing-break'));
    assert.ok(errorIds.has('prog-missing-cleanup'));
    assert.ok(errorIds.has('prog-checklist-short'));
    assert.ok(errorIds.has('prog-risks-short'));
  });

  it('rejects reversed endTime <= startTime and malformed 24-hour timestamps', () => {
    const plan = makeValidWorkhorseOutput({
      schedule: [
        { id: 's1', startTime: '08:00', endTime: '09:00', title: 'Setup', category: 'setup', owner: 'Ops', description: 'OK' },
        { id: 's2', startTime: '14:00', endTime: '13:00', title: 'Reversed Slot', category: 'program', owner: 'Ops', description: 'Bad' },
        { id: 's3', startTime: '9am', endTime: '10am', title: 'Bad Format', category: 'break', owner: 'Ops', description: 'Bad' },
        { id: 's4', startTime: '15:00', endTime: '16:00', title: 'Cleanup', category: 'cleanup', owner: 'Ops', description: 'OK' },
      ],
    });

    const report = validateEventPlanProgrammatically(plan, makeValidInput());
    assert.equal(report.isValid, false);
    assert.ok(report.criticalErrors.some((e) => e.id.startsWith('prog-time-reversed-')));
    assert.ok(report.criticalErrors.some((e) => e.id.startsWith('prog-time-format-')));
  });

  it('validates helper utilities and sample demonstration plan revision consistency', () => {
    assert.equal(parseTimeToMinutes('09:30'), 570);
    assert.equal(parseTimeToMinutes('25:00'), null);
    assert.equal(formatMinutesAsDuration(135), '2h 15m');
    assert.equal(formatInr(250000), '₹2,50,000');

    const sample = buildSampleEventPlan();
    assert.equal(sample.isSample, true);
    assert.equal(sample.revisionHistory.length, 2);
    // Round 0 must deterministically fail (budget overage + overlap)
    assert.equal(sample.revisionHistory[0].programmaticReport.isValid, false);
    assert.equal(sample.revisionHistory[0].programmaticReport.overlaps.length, 1);
    assert.equal(sample.revisionHistory[0].auditorOutput.approved, false);
    // Round 1 must deterministically pass
    assert.equal(sample.revisionHistory[1].programmaticReport.isValid, true);
    assert.equal(sample.programmaticValidation.allocatedTotalInr, 226000);
    assert.equal(sample.programmaticValidation.remainingReserveInr, 24000);
    assert.equal(sample.finalStatus, 'VERIFIED');
  });
});
