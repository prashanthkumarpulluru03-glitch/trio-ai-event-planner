export interface EventInput {
  eventType: string;
  eventDate: string; // YYYY-MM-DD
  totalBudgetInr: number;
  guestCount: number;
  additionalNotes?: string;
}

export interface MastermindWorkStream {
  streamName: string;
  objective: string;
  assignedDeliverables: string[];
  recommendedBudgetSharePercent: number;
}

export interface MastermindOutput {
  eventTitle: string;
  strategicBrief: string;
  venueAndScaleProfile: string;
  targetDurationHours: number;
  recommendedStartTime: string;
  recommendedEndTime: string;
  keyAssumptions: string[];
  mandatoryMilestones: string[];
  workStreams: MastermindWorkStream[];
  instructionsForWorkhorse: string;
}

export type ScheduleCategory = 'setup' | 'program' | 'break' | 'logistics' | 'cleanup';

export interface ScheduleItem {
  id: string;
  startTime: string; // HH:MM (24-hour)
  endTime: string; // HH:MM (24-hour)
  title: string;
  category: ScheduleCategory;
  owner: string;
  description: string;
}

export type BudgetPriority = 'essential' | 'recommended' | 'optional';

export interface BudgetItem {
  id: string;
  category: string;
  amountInr: number;
  rationale: string;
  priority: BudgetPriority;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface ChecklistItem {
  id: string;
  task: string;
  category: string;
  priority: TaskPriority;
  deadlineDaysBefore: number;
  deadlineLabel: string;
  owner: string;
}

export type RiskSeverity = 'high' | 'medium' | 'low';

export interface RiskItem {
  id: string;
  risk: string;
  severity: RiskSeverity;
  likelihood: RiskSeverity;
  mitigation: string;
}

export interface WorkhorseOutput {
  overview: {
    summary: string;
    theme: string;
    venueRecommendation: string;
    perGuestEstimateNote: string;
  };
  schedule: ScheduleItem[];
  budgetBreakdown: BudgetItem[];
  checklist: ChecklistItem[];
  risks: RiskItem[];
}

export type AuditSeverity = 'critical' | 'warning';
export type AuditArea = 'budget' | 'schedule' | 'checklist' | 'risks' | 'assumptions' | 'completeness';

export interface AuditIssue {
  id: string;
  severity: AuditSeverity;
  area: AuditArea;
  description: string;
  correctionInstruction: string;
  source: 'programmatic' | 'auditor';
}

export interface DevilsAdvocateOutput {
  approved: boolean;
  risk_level: RiskSeverity;
  summary: string;
  issues: Array<{
    id: string;
    severity: AuditSeverity;
    area: AuditArea;
    description: string;
  }>;
  corrections: string[];
  strengths: string[];
}

export interface ComputedBudgetRow extends BudgetItem {
  computedPercentOfTotal: number;
  computedPercentOfAllocated: number;
}

export interface ScheduleOverlapDetail {
  firstItemId: string;
  firstTitle: string;
  firstRange: string;
  secondItemId: string;
  secondTitle: string;
  secondRange: string;
  overlapMinutes: number;
}

export interface ProgrammaticValidationReport {
  isValid: boolean;
  totalBudgetInr: number;
  allocatedTotalInr: number;
  remainingReserveInr: number;
  allocatedPercent: number;
  reservePercent: number;
  perGuestBudgetInr: number;
  perGuestAllocatedInr: number;
  computedBudgetRows: ComputedBudgetRow[];
  scheduleDurationMinutes: number;
  overlaps: ScheduleOverlapDetail[];
  chronologicalOrderValid: boolean;
  hasSetupBlock: boolean;
  hasBreakBlock: boolean;
  hasCleanupBlock: boolean;
  criticalErrors: AuditIssue[];
  warnings: AuditIssue[];
}

export type AgentRole = 'mastermind' | 'workhorse' | 'devils_advocate' | 'validator';
export type AgentCardStatus =
  | 'idle'
  | 'working'
  | 'completed'
  | 'revising'
  | 'rejected'
  | 'verified'
  | 'unresolved';

export interface AgentActivityEntry {
  id: string;
  timestamp: string;
  agent: AgentRole;
  round: number;
  title: string;
  received: string;
  generated: string;
  corrected?: string;
  durationMs?: number;
  outcome: 'info' | 'success' | 'warning' | 'error';
}

export interface RevisionRoundRecord {
  round: number; // 0 = initial draft, 1 = revision 1, 2 = revision 2
  workhorseOutput: WorkhorseOutput;
  programmaticReport: ProgrammaticValidationReport;
  auditorOutput: DevilsAdvocateOutput;
  combinedCriticalCount: number;
  combinedWarningCount: number;
}

export type FinalAuditStatus = 'VERIFIED' | 'VERIFIED_WITH_WARNINGS' | 'UNRESOLVED_ISSUES';

export interface EventPlanResult {
  planId: string;
  createdAt: string;
  isSample: boolean;
  input: EventInput;
  mastermind: MastermindOutput;
  workhorse: WorkhorseOutput;
  programmaticValidation: ProgrammaticValidationReport;
  finalAuditorOutput: DevilsAdvocateOutput;
  revisionHistory: RevisionRoundRecord[];
  roundsExecuted: number; // 0 = verified on initial draft, 1 = 1 revision round, 2 = 2 revision rounds
  maxRevisionRounds: number;
  finalStatus: FinalAuditStatus;
  unresolvedIssues: AuditIssue[];
  allWarnings: AuditIssue[];
  activityLog: AgentActivityEntry[];
}

export interface AgentStatusState {
  mastermind: {
    status: AgentCardStatus;
    message: string;
    round: number;
  };
  workhorse: {
    status: AgentCardStatus;
    message: string;
    round: number;
  };
  devils_advocate: {
    status: AgentCardStatus;
    message: string;
    round: number;
  };
}
