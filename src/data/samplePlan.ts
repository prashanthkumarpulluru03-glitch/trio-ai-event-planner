import type {
  DevilsAdvocateOutput,
  EventInput,
  EventPlanResult,
  MastermindOutput,
  WorkhorseOutput,
} from '../shared/types.ts';
import { validateEventPlanProgrammatically } from '../shared/validator.ts';

/**
 * Generates a clearly labelled demonstration plan showcasing a real 1-round
 * correction loop (Round 0 rejected with approved: false for INR budget overage
 * and 15-min overlap; Round 1 revised and approved: true). Never mixed with user plans.
 */
export function buildSampleEventPlan(): EventPlanResult {
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 28);
  const sampleDateStr = futureDate.toISOString().slice(0, 10);

  const input: EventInput = {
    eventType: 'College Tech & Cultural Fest',
    eventDate: sampleDateStr,
    totalBudgetInr: 250000,
    guestCount: 350,
    additionalNotes:
      'Main college auditorium + courtyard stalls, evening band showcase, vegetarian snack boxes for all attendees.',
  };

  const mastermind: MastermindOutput = {
    eventTitle: 'AetherFest — Annual College Tech & Cultural Fest',
    strategicBrief:
      'Execute a high-energy single-day campus fest for 350 students balancing morning technical showcases, afternoon interactive competitions, and an evening cultural showcase while maintaining an 8–10% cash reserve for vendor contingencies.',
    venueAndScaleProfile:
      'In-house college auditorium (400-seat capacity, zero commercial rent) paired with courtyard canopy stalls and rented pro-grade PA/lighting rig.',
    targetDurationHours: 13.5,
    recommendedStartTime: '07:30',
    recommendedEndTime: '21:00',
    keyAssumptions: [
      'College auditorium and courtyard are booked internally with only utility and housekeeping charges applicable.',
      'Student volunteer core team (24 members) handles registration desk, stage runners, and crowd ushering at zero labor cost.',
      'Vegetarian snack boxes and afternoon lunch packets are sourced via bulk campus caterer at ~₹240–₹260 per attendee.',
      'External sound, lighting, and generator backup are contracted from a local campus-approved AV vendor.',
      'Prize pool and mementos are fixed ahead of registrations to cap variable spend.',
    ],
    mandatoryMilestones: [
      '07:30–09:00 Venue setup, stage rigging, sound check, and registration desk readiness',
      '09:00–10:00 Attendee check-in and inauguration keynote',
      '10:00–13:00 Core technical sprint & project expo',
      '13:00–14:00 Catered lunch and refreshment break',
      '14:00–16:30 Quiz finals and workshop breakout',
      '16:30–17:00 High-tea and stage acoustic changeover',
      '17:00–19:45 Cultural performances, battle of bands, and awards',
      '19:45–21:00 Audience dispersal, AV teardown, and campus cleanup handover',
    ],
    workStreams: [
      {
        streamName: 'Audio-Visual & Stage Production',
        objective: 'Deliver reliable auditorium sound, stage lighting, LED backdrop, and backup genset.',
        assignedDeliverables: ['PA system + 4 wireless mics', 'Stage truss lighting', 'Backup power test'],
        recommendedBudgetSharePercent: 26,
      },
      {
        streamName: 'Hospitality & Bulk Catering',
        objective: 'Serve hygienic lunch packets and evening tea/snacks for 350 attendees plus 25 crew/judges.',
        assignedDeliverables: ['375 vegetarian lunch boxes', 'Evening chai & snack counter', 'Drinking water dispensers'],
        recommendedBudgetSharePercent: 36,
      },
      {
        streamName: 'Decor, Branding & Print Collateral',
        objective: 'Create cohesive campus signage, stage flex/backdrop, ID lanyards, and certificates.',
        assignedDeliverables: ['Main stage backdrop', 'Directional standees', '400 printed lanyards & certificates'],
        recommendedBudgetSharePercent: 12,
      },
      {
        streamName: 'Competitions, Prizes & Guest Honorarium',
        objective: 'Fund technical/cultural prize pools and judge mementos.',
        assignedDeliverables: ['Cash/voucher prizes across 4 tracks', 'Trophies & judge plaques'],
        recommendedBudgetSharePercent: 16,
      },
    ],
    instructionsForWorkhorse:
      'Keep total itemized spend between ₹2,20,000 and ₹2,32,000 so ₹18,000–₹30,000 remains unallocated as reserve. Ensure zero schedule overlaps, include dedicated setup, lunch, tea changeover, and post-event cleanup blocks.',
  };

  const round0Workhorse: WorkhorseOutput = {
    overview: {
      summary:
        'A full-day student tech and cultural showcase combining morning coding/hardware expos, afternoon quizzes, and an evening live band finale.',
      theme: 'Future Campus — Where Engineering Meets Live Art',
      venueRecommendation: 'Main College Auditorium (400 seats) + Central Courtyard Stalls',
      perGuestEstimateNote: 'Initial draft allocated ₹746/guest (exceeded ₹2,50,000 cap).',
    },
    schedule: [
      {
        id: 's1',
        startTime: '07:30',
        endTime: '09:00',
        title: 'Stage Rigging, Sound Check & Desk Setup',
        category: 'setup',
        owner: 'Logistics & AV Crew',
        description: 'Rig PA system, test wireless microphones, set up courtyard expo tables, and arrange registration kits.',
      },
      {
        id: 's2',
        startTime: '09:00',
        endTime: '10:00',
        title: 'Attendee Registration & Opening Keynote',
        category: 'program',
        owner: 'Hospitality & Anchor Team',
        description: 'QR badge check-in at auditorium foyer followed by faculty welcome and industry guest keynote.',
      },
      {
        id: 's3',
        startTime: '10:00',
        endTime: '13:00',
        title: 'Tech Sprint Finals & Courtyard Project Expo',
        category: 'program',
        owner: 'Technical Committee',
        description: 'Live demos across 20 student stalls alongside auditorium coding finals and jury scoring.',
      },
      {
        id: 's4',
        startTime: '12:45',
        endTime: '14:00',
        title: 'Catered Lunch & Networking Break',
        category: 'break',
        owner: 'Catering Lead',
        description: 'Distributed meal counters in courtyard to serve 350 students and 25 volunteers/judges.',
      },
      {
        id: 's5',
        startTime: '14:00',
        endTime: '16:30',
        title: 'Tech Quiz Finals & Design Workshop',
        category: 'program',
        owner: 'Events Team',
        description: 'Buzzer-round campus quiz followed by interactive product prototyping jam.',
      },
      {
        id: 's6',
        startTime: '16:30',
        endTime: '17:00',
        title: 'Evening Refreshments & Band Sound Check',
        category: 'break',
        owner: 'AV & Hospitality Crew',
        description: 'Tea and snack boxes distributed while backline drums and amps are sound-checked.',
      },
      {
        id: 's7',
        startTime: '17:00',
        endTime: '19:45',
        title: 'Cultural Showcase, Battle of Bands & Awards',
        category: 'program',
        owner: 'Cultural Secretary',
        description: 'Dance ensembles, student bands, and prize distribution ceremony.',
      },
      {
        id: 's8',
        startTime: '19:45',
        endTime: '21:00',
        title: 'Venue Teardown, AV Pack-Out & Cleanup',
        category: 'cleanup',
        owner: 'Operations & Housekeeping',
        description: 'Dismantle lighting/sound rig, segregate waste, return borrowed furniture, and complete venue sign-off.',
      },
    ],
    budgetBreakdown: [
      { id: 'b1', category: 'Catering & Drinking Water (375 pax)', amountInr: 105000, rationale: 'Lunch boxes + evening snacks + water cans.', priority: 'essential' },
      { id: 'b2', category: 'Sound, Stage Lighting & LED Wall', amountInr: 72000, rationale: 'Full auditorium PA, truss lights, and LED screen.', priority: 'essential' },
      { id: 'b3', category: 'Prize Pool, Trophies & Judge Honoraria', amountInr: 42000, rationale: 'Cash awards and mementos across 4 competitions.', priority: 'essential' },
      { id: 'b4', category: 'Decor, Stage Backdrop & Print Collateral', amountInr: 28000, rationale: 'Flex backdrop, standees, lanyards, and certificates.', priority: 'recommended' },
      { id: 'b5', category: 'Housekeeping, Security & Genset Fuel', amountInr: 14000, rationale: 'Generator diesel, extra campus guards, and cleaning.', priority: 'essential' },
    ],
    checklist: [
      { id: 'c1', task: 'Obtain principal & campus security written venue approval', category: 'Permissions', priority: 'high', deadlineDaysBefore: 21, deadlineLabel: 'T-21 days', owner: 'Fest Convener' },
      { id: 'c2', task: 'Lock AV vendor quote and pay 30% booking advance', category: 'Vendors', priority: 'high', deadlineDaysBefore: 18, deadlineLabel: 'T-18 days', owner: 'Production Lead' },
      { id: 'c3', task: 'Finalize vegetarian menu tasting and 375-pax catering PO', category: 'Catering', priority: 'high', deadlineDaysBefore: 14, deadlineLabel: 'T-14 days', owner: 'Hospitality Lead' },
      { id: 'c4', task: 'Confirm keynote speaker and 4 competition judges', category: 'Program', priority: 'high', deadlineDaysBefore: 12, deadlineLabel: 'T-12 days', owner: 'Technical Secretary' },
      { id: 'c5', task: 'Send backdrop, standee, and lanyard artwork to printer', category: 'Design', priority: 'medium', deadlineDaysBefore: 7, deadlineLabel: 'T-7 days', owner: 'Design Head' },
      { id: 'c6', task: 'Brief 24 student volunteers on ushering and crowd flow', category: 'Operations', priority: 'medium', deadlineDaysBefore: 2, deadlineLabel: 'T-2 days', owner: 'Operations Lead' },
    ],
    risks: [
      { id: 'r1', risk: 'Sudden auditorium power trip during live band set', severity: 'high', likelihood: 'medium', mitigation: 'Pre-test campus backup generator at 08:00 and place sound mixer on dedicated UPS.' },
      { id: 'r2', risk: 'Lunch queue congestion for 350 attendees', severity: 'medium', likelihood: 'high', mitigation: 'Split service into 4 parallel coupon-verified counters across the courtyard.' },
      { id: 'r3', risk: 'Competition run-over delaying evening cultural slots', severity: 'medium', likelihood: 'medium', mitigation: 'Assign a dedicated stage timekeeper with hard 5-minute warning cards.' },
    ],
  };

  const round0Validation = validateEventPlanProgrammatically(round0Workhorse, input);

  const round0Auditor: DevilsAdvocateOutput = {
    approved: false,
    risk_level: 'high',
    summary:
      'Rejected on initial audit: total allocated spend (₹2,61,000) breaches the ₹2,50,000 INR ceiling by ₹11,000, and the lunch counter overlaps Tech Sprint Finals by 15 minutes. Safety/medical readiness tasks are also missing.',
    issues: [
      {
        id: 'da-r0-1',
        severity: 'critical',
        area: 'budget',
        description: 'Allocated spend is ₹2,61,000, exceeding the ₹2,50,000 user budget by ₹11,000 with negative reserve.',
      },
      {
        id: 'da-r0-2',
        severity: 'critical',
        area: 'schedule',
        description: 'Catered Lunch (12:45–14:00) overlaps Tech Sprint Finals (10:00–13:00) by 15 minutes.',
      },
      {
        id: 'da-r0-3',
        severity: 'warning',
        area: 'checklist',
        description: 'Checklist lacks a first-aid kit / campus medical standby check and T-1 day AV dry-run.',
      },
    ],
    corrections: [
      'Reduce catering to ₹92,000 (~₹245/pax), switch LED wall to projector+lighting package (₹58,000), and trim decor to ₹22,000 so total spend stays near ₹2,26,000 with ~₹24,000 reserve.',
      'End Tech Sprint Finals at 12:45, add a 15-minute score lock & transition block (12:45–13:00), and start Catered Lunch at 13:00.',
      'Add campus infirmary/first-aid confirmation, fire-exit walkthrough, and T-1 day generator load test to the preparation checklist.',
    ],
    strengths: [
      'Includes dedicated pre-event setup, lunch/tea breaks, and post-event cleanup blocks.',
      'Realistic assumption of zero commercial venue rent by leveraging the college auditorium.',
    ],
  };

  const round1Workhorse: WorkhorseOutput = {
    overview: {
      summary:
        'A full-day campus tech and cultural festival for 350 students uniting morning engineering demos, afternoon competitions, and an evening live music finale—balanced cleanly within ₹2,50,000 with a 9.6% contingency reserve.',
      theme: 'Future Campus — Engineering Meets Live Culture',
      venueRecommendation: 'Main College Auditorium (400-seat hall) + Shaded Central Courtyard Stalls',
      perGuestEstimateNote: '₹646 allocated per guest across all production, catering, prizes, and operations (leaving ₹69/guest reserve).',
    },
    schedule: [
      {
        id: 's1',
        startTime: '07:30',
        endTime: '09:00',
        title: 'Stage Rigging, AV Sound Check & Desk Setup',
        category: 'setup',
        owner: 'Logistics & AV Crew',
        description: 'Complete PA rig calibration, wireless mic testing, courtyard canopy setup, power UPS check, and registration kit layout.',
      },
      {
        id: 's2',
        startTime: '09:00',
        endTime: '10:00',
        title: 'Attendee Check-In & Inaugural Keynote',
        category: 'program',
        owner: 'Hospitality & Anchor Team',
        description: 'Fast-lane QR badge distribution across 3 foyer desks followed by faculty welcome and industry keynote.',
      },
      {
        id: 's3',
        startTime: '10:00',
        endTime: '12:45',
        title: 'Tech Sprint Finals & Courtyard Project Expo',
        category: 'program',
        owner: 'Technical Committee',
        description: '20 student prototype booths open in the courtyard while 10 finalist teams present inside the auditorium.',
      },
      {
        id: 's4',
        startTime: '12:45',
        endTime: '13:00',
        title: 'Expo Jury Score Lock & Dining Transition',
        category: 'logistics',
        owner: 'Floor Coordinators',
        description: 'Collect final judge score sheets and guide attendees smoothly toward courtyard meal counters.',
      },
      {
        id: 's5',
        startTime: '13:00',
        endTime: '14:00',
        title: 'Catered Lunch & Networking Break',
        category: 'break',
        owner: 'Catering Lead',
        description: 'Four parallel vegetarian meal-box counters serving 350 attendees plus dedicated crew/judge dining zone.',
      },
      {
        id: 's6',
        startTime: '14:00',
        endTime: '16:15',
        title: 'Campus Tech Quiz Finals & Rapid Design Jam',
        category: 'program',
        owner: 'Events Committee',
        description: 'Interactive buzzer quiz finals followed by a 60-minute team product challenge.',
      },
      {
        id: 's7',
        startTime: '16:15',
        endTime: '17:00',
        title: 'Evening High-Tea & Band Backline Changeover',
        category: 'break',
        owner: 'AV & Hospitality Crew',
        description: 'Serve evening chai and snack boxes in the foyer while sound engineers complete band line-check.',
      },
      {
        id: 's8',
        startTime: '17:00',
        endTime: '19:45',
        title: 'Cultural Showcase, Battle of Bands & Awards',
        category: 'program',
        owner: 'Cultural Secretary',
        description: 'Curated dance showcases, 4 student rock/indie bands, and grand prize distribution ceremony.',
      },
      {
        id: 's9',
        startTime: '19:45',
        endTime: '21:00',
        title: 'Audience Dispersal, AV Teardown & Campus Cleanup',
        category: 'cleanup',
        owner: 'Operations & Housekeeping',
        description: 'Managed exit ushering, vendor equipment pack-out, waste segregation, and formal auditorium handover.',
      },
    ],
    budgetBreakdown: [
      {
        id: 'b1',
        category: 'Catering, Evening Snacks & Water (375 pax)',
        amountInr: 92000,
        rationale: 'Bulk vegetarian lunch boxes (~₹175/head), evening tea & snacks (~₹60/head), and 25 chilled water jars.',
        priority: 'essential',
      },
      {
        id: 'b2',
        category: 'Sound System, Stage Lighting & Projector Rig',
        amountInr: 58000,
        rationale: 'Auditorium line-array PA, 4 wireless mics, stage wash/moving lights, band monitors, and high-lumen projector.',
        priority: 'essential',
      },
      {
        id: 'b3',
        category: 'Competition Prizes, Trophies & Judge Mementos',
        amountInr: 36000,
        rationale: 'Cash/voucher prize pool across 4 tracks plus engraved plaques and certificates.',
        priority: 'essential',
      },
      {
        id: 'b4',
        category: 'Stage Backdrop, Courtyard Canopies & Print',
        amountInr: 22000,
        rationale: 'Fabric stage backdrop, 6 courtyard expo canopy tables, directional standees, and 400 lanyards.',
        priority: 'recommended',
      },
      {
        id: 'b5',
        category: 'Backup Genset Fuel, Security & Housekeeping',
        amountInr: 14000,
        rationale: 'Generator diesel allocation, 4 additional evening campus guards, and post-event deep cleaning.',
        priority: 'essential',
      },
      {
        id: 'b6',
        category: 'Photography, Reel Coverage & Medical Kit',
        amountInr: 4000,
        rationale: 'Student media kit rental, memory cards, and stocked first-aid supplies at registration desk.',
        priority: 'optional',
      },
    ],
    checklist: [
      { id: 'c1', task: 'Obtain written auditorium, courtyard, and sound-curfew approval from college admin', category: 'Permissions', priority: 'high', deadlineDaysBefore: 21, deadlineLabel: 'T-21 days', owner: 'Fest Convener' },
      { id: 'c2', task: 'Lock AV & stage lighting vendor contract with 30% booking deposit', category: 'Vendors', priority: 'high', deadlineDaysBefore: 18, deadlineLabel: 'T-18 days', owner: 'Production Lead' },
      { id: 'c3', task: 'Complete menu tasting and sign 375-pax vegetarian catering purchase order', category: 'Catering', priority: 'high', deadlineDaysBefore: 14, deadlineLabel: 'T-14 days', owner: 'Hospitality Lead' },
      { id: 'c4', task: 'Confirm keynote speaker, 4 jury members, and travel reimbursements', category: 'Program', priority: 'high', deadlineDaysBefore: 12, deadlineLabel: 'T-12 days', owner: 'Technical Secretary' },
      { id: 'c5', task: 'Close online team registrations and export QR check-in master sheet', category: 'Registrations', priority: 'high', deadlineDaysBefore: 5, deadlineLabel: 'T-5 days', owner: 'Registration Lead' },
      { id: 'c6', task: 'Approve final print proofs for backdrop, standees, badges, and certificates', category: 'Design', priority: 'medium', deadlineDaysBefore: 7, deadlineLabel: 'T-7 days', owner: 'Design Head' },
      { id: 'c7', task: 'Confirm campus infirmary nurse on call and stock registration first-aid kit', category: 'Safety', priority: 'high', deadlineDaysBefore: 4, deadlineLabel: 'T-4 days', owner: 'Safety Officer' },
      { id: 'c8', task: 'Conduct T-1 day physical stage walk-through, fire-exit check, and volunteer briefing', category: 'Operations', priority: 'high', deadlineDaysBefore: 1, deadlineLabel: 'T-1 day', owner: 'Operations Lead' },
      { id: 'c9', task: 'Test backup generator changeover and console UPS before doors open', category: 'Technical', priority: 'high', deadlineDaysBefore: 0, deadlineLabel: 'Event 08:00', owner: 'AV Lead' },
    ],
    risks: [
      { id: 'r1', risk: 'Auditorium power trip during Battle of Bands', severity: 'high', likelihood: 'medium', mitigation: 'Keep mixing console on online UPS and perform a live generator load test at 08:00.' },
      { id: 'r2', risk: 'Lunch queue bottleneck for 350 attendees', severity: 'medium', likelihood: 'high', mitigation: 'Operate 4 parallel coupon-verified counters with dedicated drinking water stations away from food queues.' },
      { id: 'r3', risk: 'Afternoon rain impacting courtyard project expo', severity: 'medium', likelihood: 'low', mitigation: 'Reserve covered ground-floor corridor bays as immediate rain fallback for the 20 expo tables.' },
      { id: 'r4', risk: 'Band changeover overrun pushing past campus 20:00 noise curfew', severity: 'high', likelihood: 'medium', mitigation: 'Use shared drum kit backline, enforce strict 45-min changeover buffer, and appoint an authoritative stage manager.' },
    ],
  };

  const round1Validation = validateEventPlanProgrammatically(round1Workhorse, input);

  const round1Auditor: DevilsAdvocateOutput = {
    approved: true,
    risk_level: 'low',
    summary:
      'Approved after Revision Round 1. Allocated spend is ₹2,26,000 (90.4% of ₹2,50,000), leaving a healthy ₹24,000 (9.6%) contingency reserve. All 9 schedule blocks are strictly chronological with zero overlaps, and safety/AV prep tasks are covered.',
    issues: [],
    corrections: [],
    strengths: [
      'Clean 9.6% unallocated reserve (₹24,000) protects against last-minute catering headcount spikes.',
      'Dedicated 15-minute transition block eliminates lunch congestion and scoring rush.',
      'Actionable Indian campus risk mitigations including noise-curfew management and shared band backline.',
    ],
  };

  const now = Date.now();
  const ts = (offsetSec: number) => new Date(now - offsetSec * 1000).toISOString();

  return {
    planId: 'sample-aetherfest-2026',
    createdAt: new Date(now).toISOString(),
    isSample: true,
    input,
    mastermind,
    workhorse: round1Workhorse,
    programmaticValidation: round1Validation,
    finalAuditorOutput: round1Auditor,
    revisionHistory: [
      {
        round: 0,
        workhorseOutput: round0Workhorse,
        programmaticReport: round0Validation,
        auditorOutput: round0Auditor,
        combinedCriticalCount: round0Validation.criticalErrors.length + 2,
        combinedWarningCount: round0Validation.warnings.length + 1,
      },
      {
        round: 1,
        workhorseOutput: round1Workhorse,
        programmaticReport: round1Validation,
        auditorOutput: round1Auditor,
        combinedCriticalCount: 0,
        combinedWarningCount: 0,
      },
    ],
    roundsExecuted: 1,
    maxRevisionRounds: 2,
    finalStatus: 'VERIFIED',
    unresolvedIssues: [],
    allWarnings: [],
    activityLog: [
      {
        id: 's-log-1',
        timestamp: ts(32),
        agent: 'mastermind',
        round: 0,
        title: 'Strategic breakdown & Workhorse directive generated',
        received: 'Event: "College Tech & Cultural Fest" · Budget: ₹2,50,000 · Guests: 350',
        generated: 'Blueprint "AetherFest" (07:30–21:00), 4 operational workstreams, 5 assumptions, and INR reserve targets.',
        outcome: 'success',
      },
      {
        id: 's-log-2',
        timestamp: ts(24),
        agent: 'workhorse',
        round: 0,
        title: 'Initial schedule, INR budget & checklist drafted',
        received: 'Event details + Mastermind JSON (4 workstreams, ceiling ₹2,50,000)',
        generated: '8 schedule blocks, 5 INR budget categories (₹2,61,000 total), 6 checklist items, and 3 risks.',
        outcome: 'info',
      },
      {
        id: 's-log-3',
        timestamp: ts(23),
        agent: 'validator',
        round: 0,
        title: 'Deterministic validation flagged errors',
        received: 'Raw Workhorse Round 0 JSON (5 budget rows, 8 schedule blocks)',
        generated: 'JS-computed spend: ₹2,61,000 / ₹2,50,000 (104.4%) · Overlaps: 1 (15 min) · Critical defects: 2.',
        corrected: 'Budget exceeded by ₹11,000 | Overlap between Tech Sprint Finals (10:00–13:00) and Catered Lunch (12:45–14:00)',
        outcome: 'error',
      },
      {
        id: 's-log-4',
        timestamp: ts(16),
        agent: 'devils_advocate',
        round: 0,
        title: 'Rejected draft — requesting Revision 1',
        received: 'Actual Workhorse Round 0 output + deterministic JS report',
        generated: 'approved: false · risk_level: high · 2 critical issues, 1 warning.',
        corrected: 'Trim catering/AV/decor to ~₹2,26,000 | Separate Tech Sprint & Lunch with 15-min transition | Add safety & T-1 dry-run tasks',
        outcome: 'error',
      },
      {
        id: 's-log-5',
        timestamp: ts(9),
        agent: 'workhorse',
        round: 1,
        title: 'Regenerated event plan (Revision Round 1)',
        received: 'Previous draft + 3 correction directives from Devil\'s Advocate + deterministic defects',
        generated: 'Updated to 9 non-overlapping blocks, 6 INR budget items (₹2,26,000 allocated, ₹24,000 reserve), and 9 tasks.',
        corrected: 'Cut ₹35,000 across catering/AV/decor | Inserted 12:45–13:00 transition block | Added medical & generator checks',
        outcome: 'warning',
      },
      {
        id: 's-log-6',
        timestamp: ts(8),
        agent: 'validator',
        round: 1,
        title: 'Deterministic validation passed',
        received: 'Raw Workhorse Round 1 JSON (6 budget rows, 9 schedule blocks)',
        generated: 'JS-computed spend: ₹2,26,000 / ₹2,50,000 (90.4%) · Reserve: ₹24,000 (9.6%) · Overlaps: 0 · Critical defects: 0.',
        outcome: 'success',
      },
      {
        id: 's-log-7',
        timestamp: ts(2),
        agent: 'devils_advocate',
        round: 1,
        title: 'Audit approved — zero critical errors',
        received: 'Actual Workhorse Round 1 output + deterministic JS report (0 programmatic errors)',
        generated: 'approved: true · risk_level: low · All budget, overlap, and readiness checks passed.',
        outcome: 'success',
      },
    ],
  };
}
