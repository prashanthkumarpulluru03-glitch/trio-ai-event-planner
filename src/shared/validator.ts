import type {
  AuditIssue,
  ComputedBudgetRow,
  EventInput,
  ProgrammaticValidationReport,
  ScheduleOverlapDetail,
  WorkhorseOutput,
} from './types.ts';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Parses a 24-hour "HH:MM" timestamp into minutes since midnight.
 * Returns null if invalid.
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  if (typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const match = TIME_24H_REGEX.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

export function formatMinutesAsDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0 min';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Validates raw user inputs before calling the AI pipeline.
 */
export function validateEventInput(input: Partial<EventInput>): string[] {
  const errors: string[] = [];

  if (!input.eventType || typeof input.eventType !== 'string' || input.eventType.trim().length < 3) {
    errors.push('Event type must be at least 3 characters (for example: College Tech Fest, Birthday Party, Design Workshop).');
  } else if (input.eventType.trim().length > 120) {
    errors.push('Event type must be under 120 characters.');
  }

  if (!input.eventDate || typeof input.eventDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate)) {
    errors.push('Please select a valid event date (YYYY-MM-DD).');
  } else {
    const parsedDate = new Date(`${input.eventDate}T00:00:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push('The selected event date is not a valid calendar date.');
    }
  }

  const budget = Number(input.totalBudgetInr);
  if (!Number.isFinite(budget) || budget < 1000) {
    errors.push('Total budget must be at least ₹1,000 INR.');
  } else if (budget > 100_000_000) {
    errors.push('Total budget cannot exceed ₹10,00,00,000 INR.');
  }

  const guests = Number(input.guestCount);
  if (!Number.isFinite(guests) || !Number.isInteger(guests) || guests < 5) {
    errors.push('Number of guests must be a whole number of at least 5.');
  } else if (guests > 50_000) {
    errors.push('Number of guests cannot exceed 50,000.');
  }

  return errors;
}

/**
 * Independent, deterministic JavaScript validator.
 * Never relies on AI assertions for arithmetic, budget totals, percentages,
 * chronological ordering, overlap detection, or required structural fields.
 */
export function validateEventPlanProgrammatically(
  plan: WorkhorseOutput,
  input: EventInput
): ProgrammaticValidationReport {
  const criticalErrors: AuditIssue[] = [];
  const warnings: AuditIssue[] = [];

  const totalBudgetInr = Math.max(0, Math.round(Number(input.totalBudgetInr) || 0));
  const guestCount = Math.max(1, Math.round(Number(input.guestCount) || 1));

  // 1. Validate required top-level sections
  if (!plan || typeof plan !== 'object') {
    criticalErrors.push({
      id: 'prog-missing-plan',
      severity: 'critical',
      area: 'completeness',
      description: 'Workhorse returned an empty or malformed event plan object.',
      correctionInstruction: 'Return a complete JSON object containing overview, schedule, budgetBreakdown, checklist, and risks.',
      source: 'programmatic',
    });
  }

  if (!plan?.overview?.summary?.trim()) {
    criticalErrors.push({
      id: 'prog-missing-overview',
      severity: 'critical',
      area: 'completeness',
      description: 'Event overview summary is missing.',
      correctionInstruction: 'Provide a concise, concrete overview summary describing the event concept and execution plan.',
      source: 'programmatic',
    });
  }

  // 2. Independent Budget Arithmetic Validation
  const budgetItems = Array.isArray(plan?.budgetBreakdown) ? plan.budgetBreakdown : [];
  if (budgetItems.length < 3) {
    criticalErrors.push({
      id: 'prog-budget-too-few',
      severity: 'critical',
      area: 'budget',
      description: `Budget breakdown only has ${budgetItems.length} item(s); at least 3 distinct cost categories are required.`,
      correctionInstruction: 'Break the budget into realistic, itemized INR categories (venue/logistics, catering/refreshments, decor/AV, operations, etc.).',
      source: 'programmatic',
    });
  }

  let allocatedTotalInr = 0;
  const seenBudgetCategories = new Set<string>();

  for (let i = 0; i < budgetItems.length; i++) {
    const item = budgetItems[i];
    const amt = Number(item?.amountInr);
    const label = item?.category?.trim() || `Budget Item #${i + 1}`;

    if (!item?.category?.trim()) {
      criticalErrors.push({
        id: `prog-budget-empty-cat-${i}`,
        severity: 'critical',
        area: 'budget',
        description: `Budget line #${i + 1} is missing a category name.`,
        correctionInstruction: `Assign a clear category name to budget line #${i + 1}.`,
        source: 'programmatic',
      });
    } else {
      const lower = label.toLowerCase();
      if (seenBudgetCategories.has(lower)) {
        warnings.push({
          id: `prog-budget-dup-${i}`,
          severity: 'warning',
          area: 'budget',
          description: `Duplicate budget category detected: "${label}".`,
          correctionInstruction: `Merge duplicate "${label}" allocations into a single line item.`,
          source: 'programmatic',
        });
      }
      seenBudgetCategories.add(lower);
    }

    if (!Number.isFinite(amt) || amt <= 0) {
      criticalErrors.push({
        id: `prog-budget-invalid-amt-${i}`,
        severity: 'critical',
        area: 'budget',
        description: `Budget category "${label}" has a non-positive or invalid amount (${String(item?.amountInr)}).`,
        correctionInstruction: `Set a positive integer INR amount greater than 0 for "${label}".`,
        source: 'programmatic',
      });
    } else {
      allocatedTotalInr += Math.round(amt);
    }
  }

  const remainingReserveInr = totalBudgetInr - allocatedTotalInr;
  const allocatedPercent = totalBudgetInr > 0 ? Number(((allocatedTotalInr / totalBudgetInr) * 100).toFixed(1)) : 0;
  const reservePercent = totalBudgetInr > 0 ? Number(((remainingReserveInr / totalBudgetInr) * 100).toFixed(1)) : 0;

  if (allocatedTotalInr > totalBudgetInr) {
    const overBy = allocatedTotalInr - totalBudgetInr;
    criticalErrors.push({
      id: 'prog-budget-exceeded',
      severity: 'critical',
      area: 'budget',
      description: `Allocated budget (${formatInr(allocatedTotalInr)}) exceeds user's total budget (${formatInr(totalBudgetInr)}) by ${formatInr(overBy)}.`,
      correctionInstruction: `Reduce line items by at least ${formatInr(overBy + Math.round(totalBudgetInr * 0.05))} so total allocated spend stays within ${formatInr(totalBudgetInr)} and leaves a 5–12% contingency reserve.`,
      source: 'programmatic',
    });
  } else if (remainingReserveInr < totalBudgetInr * 0.03) {
    warnings.push({
      id: 'prog-budget-thin-reserve',
      severity: 'warning',
      area: 'budget',
      description: `Contingency reserve is only ${formatInr(remainingReserveInr)} (${reservePercent}% of total budget), which leaves little cushion for last-minute price changes.`,
      correctionInstruction: 'Trim non-essential items slightly to maintain a 5% to 12% unallocated contingency reserve.',
      source: 'programmatic',
    });
  } else if (allocatedPercent < 60 && totalBudgetInr >= 5000) {
    warnings.push({
      id: 'prog-budget-underutilized',
      severity: 'warning',
      area: 'budget',
      description: `Only ${allocatedPercent}% (${formatInr(allocatedTotalInr)}) of the available ${formatInr(totalBudgetInr)} budget is allocated, leaving ${reservePercent}% unused.`,
      correctionInstruction: 'Verify whether major cost drivers (venue, catering, sound/lighting, guest experience) were omitted or under-estimated.',
      source: 'programmatic',
    });
  }

  const computedBudgetRows: ComputedBudgetRow[] = budgetItems.map((item, idx) => {
    const safeAmt = Number.isFinite(Number(item?.amountInr)) ? Math.round(Number(item.amountInr)) : 0;
    return {
      ...item,
      id: item?.id || `budget-${idx + 1}`,
      amountInr: safeAmt,
      computedPercentOfTotal: totalBudgetInr > 0 ? Number(((safeAmt / totalBudgetInr) * 100).toFixed(1)) : 0,
      computedPercentOfAllocated: allocatedTotalInr > 0 ? Number(((safeAmt / allocatedTotalInr) * 100).toFixed(1)) : 0,
    };
  });

  // 3. Independent Schedule Chronology, Duration, Overlap & Mandatory Block Checks
  const scheduleItems = Array.isArray(plan?.schedule) ? plan.schedule : [];
  const overlaps: ScheduleOverlapDetail[] = [];
  let chronologicalOrderValid = true;
  let earliestStart: number | null = null;
  let latestEnd: number | null = null;

  if (scheduleItems.length < 4) {
    criticalErrors.push({
      id: 'prog-schedule-too-short',
      severity: 'critical',
      area: 'schedule',
      description: `Schedule contains only ${scheduleItems.length} block(s); a complete event requires setup, core activities, breaks/transitions, and cleanup.`,
      correctionInstruction: 'Provide a full chronological schedule with at least 4 well-scoped time blocks including setup and cleanup.',
      source: 'programmatic',
    });
  }

  interface ParsedBlock {
    index: number;
    id: string;
    title: string;
    category: string;
    startStr: string;
    endStr: string;
    startMin: number;
    endMin: number;
  }

  const parsedBlocks: ParsedBlock[] = [];

  for (let i = 0; i < scheduleItems.length; i++) {
    const item = scheduleItems[i];
    const title = item?.title?.trim() || `Schedule Block #${i + 1}`;
    const startMin = parseTimeToMinutes(item?.startTime);
    const endMin = parseTimeToMinutes(item?.endTime);

    if (startMin === null || endMin === null) {
      criticalErrors.push({
        id: `prog-time-format-${i}`,
        severity: 'critical',
        area: 'schedule',
        description: `Schedule item "${title}" has an invalid 24-hour time format ("${item?.startTime}" – "${item?.endTime}").`,
        correctionInstruction: `Use strict 24-hour HH:MM format (e.g., "09:30" to "10:15") for "${title}".`,
        source: 'programmatic',
      });
      chronologicalOrderValid = false;
      continue;
    }

    if (endMin <= startMin) {
      criticalErrors.push({
        id: `prog-time-reversed-${i}`,
        severity: 'critical',
        area: 'schedule',
        description: `Schedule item "${title}" ends at ${item.endTime} which is not after its start time ${item.startTime}.`,
        correctionInstruction: `Fix startTime and endTime of "${title}" so endTime is strictly later than startTime on the same event day.`,
        source: 'programmatic',
      });
      chronologicalOrderValid = false;
      continue;
    }

    const duration = endMin - startMin;
    if (duration < 10) {
      warnings.push({
        id: `prog-duration-short-${i}`,
        severity: 'warning',
        area: 'schedule',
        description: `Schedule item "${title}" lasts only ${duration} minutes, which may be unrealistically brief for live transitions.`,
        correctionInstruction: `Extend "${title}" to a realistic duration of at least 15 minutes or merge it with an adjacent block.`,
        source: 'programmatic',
      });
    } else if (duration > 240 && item.category !== 'setup') {
      warnings.push({
        id: `prog-duration-long-${i}`,
        severity: 'warning',
        area: 'schedule',
        description: `Schedule item "${title}" runs for ${formatMinutesAsDuration(duration)} continuously without a scheduled break.`,
        correctionInstruction: `Split "${title}" into shorter focused segments or insert a rest/refreshment break.`,
        source: 'programmatic',
      });
    }

    if (earliestStart === null || startMin < earliestStart) earliestStart = startMin;
    if (latestEnd === null || endMin > latestEnd) latestEnd = endMin;

    parsedBlocks.push({
      index: i,
      id: item.id || `sched-${i + 1}`,
      title,
      category: item.category || 'program',
      startStr: item.startTime,
      endStr: item.endTime,
      startMin,
      endMin,
    });
  }

  // Chronological order check (as emitted in array)
  for (let i = 1; i < parsedBlocks.length; i++) {
    const prev = parsedBlocks[i - 1];
    const curr = parsedBlocks[i];
    if (curr.startMin < prev.startMin) {
      chronologicalOrderValid = false;
      criticalErrors.push({
        id: `prog-order-${prev.index}-${curr.index}`,
        severity: 'critical',
        area: 'schedule',
        description: `Schedule is out of chronological order: "${curr.title}" starts at ${curr.startStr}, earlier than preceding item "${prev.title}" (${prev.startStr}).`,
        correctionInstruction: 'Sort all schedule items strictly in ascending chronological order by startTime.',
        source: 'programmatic',
      });
    }
  }

  // Pairwise overlap detection (catches overlaps even if unsorted)
  const sortedBlocks = [...parsedBlocks].sort((a, b) => a.startMin - b.startMin);
  for (let i = 0; i < sortedBlocks.length; i++) {
    for (let j = i + 1; j < sortedBlocks.length; j++) {
      const a = sortedBlocks[i];
      const b = sortedBlocks[j];
      if (b.startMin < a.endMin) {
        const overlapMinutes = Math.min(a.endMin, b.endMin) - b.startMin;
        overlaps.push({
          firstItemId: a.id,
          firstTitle: a.title,
          firstRange: `${a.startStr}–${a.endStr}`,
          secondItemId: b.id,
          secondTitle: b.title,
          secondRange: `${b.startStr}–${b.endStr}`,
          overlapMinutes,
        });
        criticalErrors.push({
          id: `prog-overlap-${a.id}-${b.id}`,
          severity: 'critical',
          area: 'schedule',
          description: `Time overlap of ${overlapMinutes} min between "${a.title}" (${a.startStr}–${a.endStr}) and "${b.title}" (${b.startStr}–${b.endStr}).`,
          correctionInstruction: `Adjust "${b.title}" to start at or after ${a.endStr}, or shorten "${a.title}" so no activities overlap.`,
          source: 'programmatic',
        });
      }
    }
  }

  const scheduleDurationMinutes =
    earliestStart !== null && latestEnd !== null ? Math.max(0, latestEnd - earliestStart) : 0;

  // Detect setup, break, and cleanup presence via category or title keywords
  const hasSetupBlock = scheduleItems.some(
    (item) =>
      item.category === 'setup' ||
      /\b(setup|set-up|set up|preparation|prep|stage check|sound check|load-in|registration desk setup)\b/i.test(
        item.title || ''
      )
  );
  const hasBreakBlock = scheduleItems.some(
    (item) =>
      item.category === 'break' ||
      /\b(break|lunch|dinner|tea|coffee|refreshment|intermission|buffer|networking snack)\b/i.test(item.title || '')
  );
  const hasCleanupBlock = scheduleItems.some(
    (item) =>
      item.category === 'cleanup' ||
      /\b(cleanup|clean-up|clean up|teardown|tear-down|pack-up|pack up|wrap-up|wrap up|venue handover|dismantle)\b/i.test(
        item.title || ''
      )
  );

  if (!hasSetupBlock) {
    criticalErrors.push({
      id: 'prog-missing-setup',
      severity: 'critical',
      area: 'schedule',
      description: 'Schedule is missing a dedicated pre-event Setup / Readiness block.',
      correctionInstruction: 'Add a dedicated "setup" block before guests arrive for venue readiness, AV checks, and signage.',
      source: 'programmatic',
    });
  }

  if (!hasCleanupBlock) {
    criticalErrors.push({
      id: 'prog-missing-cleanup',
      severity: 'critical',
      area: 'schedule',
      description: 'Schedule is missing a post-event Cleanup / Venue Handover block.',
      correctionInstruction: 'Add a dedicated "cleanup" block at the end of the schedule for teardown, waste disposal, and vendor checkout.',
      source: 'programmatic',
    });
  }

  if (!hasBreakBlock && scheduleDurationMinutes >= 180) {
    criticalErrors.push({
      id: 'prog-missing-break',
      severity: 'critical',
      area: 'schedule',
      description: `Event runs for ${formatMinutesAsDuration(scheduleDurationMinutes)} without any scheduled break or refreshment window.`,
      correctionInstruction: 'Insert at least one dedicated "break" block (refreshments, lunch, or rest buffer) during the event.',
      source: 'programmatic',
    });
  }

  // 4. Checklist & Risks Completeness
  const checklist = Array.isArray(plan?.checklist) ? plan.checklist : [];
  if (checklist.length < 5) {
    criticalErrors.push({
      id: 'prog-checklist-short',
      severity: 'critical',
      area: 'checklist',
      description: `Preparation checklist has only ${checklist.length} item(s); at least 5 actionable pre-event tasks are required.`,
      correctionInstruction: 'Expand the preparation checklist with concrete vendor, venue, permissions, logistics, and day-before tasks.',
      source: 'programmatic',
    });
  }

  const invalidDeadlines = checklist.filter(
    (c) => typeof c.deadlineDaysBefore !== 'number' || c.deadlineDaysBefore < 0
  );
  if (invalidDeadlines.length > 0) {
    warnings.push({
      id: 'prog-checklist-deadlines',
      severity: 'warning',
      area: 'checklist',
      description: `${invalidDeadlines.length} checklist task(s) have negative or missing days-before-event values.`,
      correctionInstruction: 'Ensure every preparation task specifies a non-negative deadlineDaysBefore (0 for event day, >0 for pre-event days).',
      source: 'programmatic',
    });
  }

  const risks = Array.isArray(plan?.risks) ? plan.risks : [];
  if (risks.length < 3) {
    criticalErrors.push({
      id: 'prog-risks-short',
      severity: 'critical',
      area: 'risks',
      description: `Risk register has only ${risks.length} item(s); at least 3 event-specific operational risks with mitigations are required.`,
      correctionInstruction: 'Include at least 3 concrete risks (e.g., vendor delay, power/AV failure, crowd surge, weather) with specific mitigations.',
      source: 'programmatic',
    });
  }

  return {
    isValid: criticalErrors.length === 0,
    totalBudgetInr,
    allocatedTotalInr,
    remainingReserveInr,
    allocatedPercent,
    reservePercent,
    perGuestBudgetInr: Math.round(totalBudgetInr / guestCount),
    perGuestAllocatedInr: Math.round(allocatedTotalInr / guestCount),
    computedBudgetRows,
    scheduleDurationMinutes,
    overlaps,
    chronologicalOrderValid,
    hasSetupBlock,
    hasBreakBlock,
    hasCleanupBlock,
    criticalErrors,
    warnings,
  };
}
