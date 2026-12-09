import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CalendarClock,
  CheckSquare,
  Download,
  IndianRupee,
  Info,
  LayoutDashboard,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AgentPipelineCards } from './components/AgentPipelineCards.tsx';
import { BudgetTab } from './components/BudgetTab.tsx';
import { ChecklistTab } from './components/ChecklistTab.tsx';
import { EventInputForm } from './components/EventInputForm.tsx';
import { PlanOverviewStrip } from './components/PlanOverviewStrip.tsx';
import { buildMarkdownExport, PrintPlanDocument } from './components/PrintPlanDocument.tsx';
import { ScheduleTab } from './components/ScheduleTab.tsx';
import { VerificationTab } from './components/VerificationTab.tsx';
import { buildSampleEventPlan } from './data/samplePlan.ts';
import { streamEventPlanGeneration, type ClientStreamEvent } from './services/planStream.ts';
import type {
  AgentActivityEntry,
  AgentStatusState,
  DevilsAdvocateOutput,
  EventInput,
  EventPlanResult,
  MastermindOutput,
  ProgrammaticValidationReport,
  WorkhorseOutput,
} from './shared/types.ts';
import { validateEventPlanProgrammatically } from './shared/validator.ts';

type WorkspaceSection = 'overview' | 'schedule' | 'budget' | 'checklist' | 'verification' | 'trace';
type PlanTabId = 'schedule' | 'budget' | 'checklist' | 'verification' | 'trace';

const LAST_USER_PLAN_STORAGE_KEY = 'trio_last_user_plan_v2';

const INITIAL_AGENT_STATUS: AgentStatusState = {
  mastermind: {
    status: 'idle',
    message: 'Ready to break down requirements and assign tasks to Workhorse.',
    round: 0,
  },
  workhorse: {
    status: 'idle',
    message: 'Waiting for Mastermind JSON to build schedule, INR budget & checklist.',
    round: 0,
  },
  devils_advocate: {
    status: 'idle',
    message: 'Standing by to audit Workhorse output with deterministic JS checks.',
    round: 0,
  },
};

function getChecklistStorageKey(plan: EventPlanResult): string {
  return plan.isSample ? 'trio_checklist_sample_v2' : `trio_checklist_user_${plan.planId}`;
}

function loadCheckedMap(key: string): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadSavedUserPlan(): EventPlanResult | null {
  try {
    const raw = window.localStorage.getItem(LAST_USER_PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EventPlanResult;
    if (
      !parsed ||
      parsed.isSample ||
      !parsed.workhorse ||
      !parsed.input ||
      typeof parsed.finalAuditorOutput?.approved !== 'boolean'
    ) {
      return null;
    }
    return {
      ...parsed,
      programmaticValidation: validateEventPlanProgrammatically(parsed.workhorse, parsed.input),
    };
  } catch {
    return null;
  }
}

function deriveAgentStatusFromPlan(plan: EventPlanResult): AgentStatusState {
  const mm: AgentStatusState['mastermind'] = {
    status: 'completed',
    message: `${plan.mastermind.workStreams.length} workstreams & strategy dispatched`,
    round: 0,
  };
  const wh: AgentStatusState['workhorse'] = {
    status: 'completed',
    message:
      plan.roundsExecuted === 0
        ? `Draft ready · ${plan.workhorse.schedule.length} blocks & ${plan.workhorse.checklist.length} tasks`
        : `Revised in Round ${plan.roundsExecuted} · ${plan.workhorse.schedule.length} blocks`,
    round: plan.roundsExecuted,
  };
  const da: AgentStatusState['devils_advocate'] = {
    status: plan.finalStatus === 'UNRESOLVED_ISSUES' ? 'unresolved' : 'verified',
    message:
      plan.finalStatus === 'VERIFIED'
        ? `Approved · Risk: ${plan.finalAuditorOutput.risk_level.toUpperCase()}${plan.roundsExecuted > 0 ? ` (after Rev ${plan.roundsExecuted})` : ''}`
        : plan.finalStatus === 'VERIFIED_WITH_WARNINGS'
          ? `Approved with ${plan.allWarnings.length} note(s) · Risk: ${plan.finalAuditorOutput.risk_level.toUpperCase()}`
          : `Unapproved · ${plan.unresolvedIssues.length} critical issue(s) remain`,
    round: plan.roundsExecuted,
  };
  return { mastermind: mm, workhorse: wh, devils_advocate: da };
}

export default function App() {
  const [plan, setPlan] = useState<EventPlanResult | null>(() => loadSavedUserPlan());
  const [activeTab, setActiveTab] = useState<PlanTabId>('schedule');
  const [activeSidebar, setActiveSidebar] = useState<WorkspaceSection>('overview');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [agentStatus, setAgentStatus] = useState<AgentStatusState>(() => {
    const saved = loadSavedUserPlan();
    return saved ? deriveAgentStatusFromPlan(saved) : INITIAL_AGENT_STATUS;
  });
  const [liveMastermind, setLiveMastermind] = useState<MastermindOutput | null>(() => loadSavedUserPlan()?.mastermind ?? null);
  const [liveWorkhorse, setLiveWorkhorse] = useState<WorkhorseOutput | null>(() => loadSavedUserPlan()?.workhorse ?? null);
  const [liveValidation, setLiveValidation] = useState<ProgrammaticValidationReport | null>(
    () => loadSavedUserPlan()?.programmaticValidation ?? null
  );
  const [liveAuditor, setLiveAuditor] = useState<DevilsAdvocateOutput | null>(
    () => loadSavedUserPlan()?.finalAuditorOutput ?? null
  );
  const [liveRounds, setLiveRounds] = useState<number>(() => loadSavedUserPlan()?.roundsExecuted ?? 0);
  const [liveLog, setLiveLog] = useState<AgentActivityEntry[]>(() => loadSavedUserPlan()?.activityLog ?? []);

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const abortRef = useRef<AbortController | null>(null);
  const topSectionRef = useRef<HTMLDivElement | null>(null);
  const planSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!plan) {
      setCheckedIds({});
      return;
    }
    setCheckedIds(loadCheckedMap(getChecklistStorageKey(plan)));
  }, [plan]);

  const handleToggleChecklist = useCallback(
    (itemId: string) => {
      if (!plan) return;
      setCheckedIds((prev) => {
        const next = { ...prev, [itemId]: !prev[itemId] };
        try {
          window.localStorage.setItem(getChecklistStorageKey(plan), JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });
    },
    [plan]
  );

  const handleResetChecklist = useCallback(() => {
    if (!plan) return;
    setCheckedIds({});
    try {
      window.localStorage.removeItem(getChecklistStorageKey(plan));
    } catch {
      // Ignore storage errors
    }
  }, [plan]);

  const navigateSection = useCallback((section: WorkspaceSection) => {
    setActiveSidebar(section);
    if (section === 'overview') {
      topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setActiveTab(section);
    window.setTimeout(() => {
      planSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleLoadSample = useCallback(() => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setErrorMessage(null);
    const sample = buildSampleEventPlan();
    setPlan(sample);
    setAgentStatus(deriveAgentStatusFromPlan(sample));
    setLiveMastermind(sample.mastermind);
    setLiveWorkhorse(sample.workhorse);
    setLiveValidation(sample.programmaticValidation);
    setLiveAuditor(sample.finalAuditorOutput);
    setLiveRounds(sample.roundsExecuted);
    setLiveLog(sample.activityLog);
    setActiveTab('schedule');
    setActiveSidebar('overview');
    window.setTimeout(() => {
      planSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, []);

  const handleClearSample = useCallback(() => {
    setPlan(null);
    setAgentStatus(INITIAL_AGENT_STATUS);
    setLiveMastermind(null);
    setLiveWorkhorse(null);
    setLiveValidation(null);
    setLiveAuditor(null);
    setLiveRounds(0);
    setLiveLog([]);
    setErrorMessage(null);
    setActiveSidebar('overview');
  }, []);

  const handleCancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    setIsGenerating(false);
    setErrorMessage('Plan generation was cancelled.');
  }, []);

  const handleGeneratePlan = useCallback(async (input: EventInput) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Strictly isolate real plans from sample data
    setPlan(null);
    setErrorMessage(null);
    setIsGenerating(true);
    setLiveMastermind(null);
    setLiveWorkhorse(null);
    setLiveValidation(null);
    setLiveAuditor(null);
    setLiveRounds(0);
    setLiveLog([]);
    setAgentStatus({
      mastermind: { status: 'working', message: 'Starting strategic analysis...', round: 0 },
      workhorse: { status: 'idle', message: 'Waiting for Mastermind JSON...', round: 0 },
      devils_advocate: { status: 'idle', message: 'Waiting for Workhorse output...', round: 0 },
    });

    const handleStreamEvent = (event: ClientStreamEvent) => {
      switch (event.type) {
        case 'agent_status':
          setAgentStatus((prev) => ({
            ...prev,
            [event.agent]: {
              status: event.status,
              message: event.message,
              round: event.round,
            },
          }));
          if (event.round > 0) setLiveRounds(event.round);
          break;
        case 'log':
          setLiveLog((prev) => [...prev, event.entry]);
          break;
        case 'mastermind_output':
          setLiveMastermind(event.output);
          break;
        case 'workhorse_output':
          setLiveWorkhorse(event.output);
          setLiveValidation(event.validation);
          setLiveRounds(event.round);
          break;
        case 'auditor_output':
          setLiveAuditor(event.output);
          setLiveRounds(event.round);
          break;
        case 'complete': {
          const verifiedResult: EventPlanResult = {
            ...event.result,
            isSample: false,
            programmaticValidation: validateEventPlanProgrammatically(
              event.result.workhorse,
              event.result.input
            ),
          };
          setPlan(verifiedResult);
          setAgentStatus(deriveAgentStatusFromPlan(verifiedResult));
          setActiveTab('schedule');
          try {
            window.localStorage.setItem(LAST_USER_PLAN_STORAGE_KEY, JSON.stringify(verifiedResult));
          } catch {
            // Ignore localStorage failures
          }
          window.setTimeout(() => {
            planSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }, 150);
          break;
        }
        case 'error':
          setErrorMessage(event.message);
          break;
      }
    };

    try {
      await streamEventPlanGeneration(input, handleStreamEvent, controller.signal);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Failed to generate event plan.';
      setErrorMessage(msg);
      setAgentStatus((prev) => ({
        mastermind: prev.mastermind.status === 'working' ? { ...prev.mastermind, status: 'idle', message: 'Interrupted by error.' } : prev.mastermind,
        workhorse: prev.workhorse.status === 'working' || prev.workhorse.status === 'revising' ? { ...prev.workhorse, status: 'idle', message: 'Interrupted by error.' } : prev.workhorse,
        devils_advocate: prev.devils_advocate.status === 'working' ? { ...prev.devils_advocate, status: 'idle', message: 'Interrupted by error.' } : prev.devils_advocate,
      }));
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const handlePrintPlan = useCallback(() => {
    if (!plan) return;
    window.print();
  }, [plan]);

  const handleDownloadMarkdown = useCallback(() => {
    if (!plan) return;
    const md = buildMarkdownExport(plan, checkedIds);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = plan.mastermind.eventTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    link.href = url;
    link.download = `trio-plan-${slug || 'event'}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [plan, checkedIds]);

  const completedChecklistCount = useMemo(() => {
    if (!plan) return 0;
    return plan.workhorse.checklist.filter((item) => checkedIds[item.id]).length;
  }, [plan, checkedIds]);

  const sidebarItems: Array<{ id: WorkspaceSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Command Center', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'schedule', label: 'Schedule', icon: <CalendarClock className="w-4 h-4" /> },
    { id: 'budget', label: 'Budget Analytics', icon: <IndianRupee className="w-4 h-4" /> },
    { id: 'checklist', label: 'Checklist', icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'verification', label: 'Audit & Risks', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'trace', label: 'Activity Trace', icon: <Activity className="w-4 h-4" /> },
  ];

  const planTabs: Array<{ id: PlanTabId; label: string; shortLabel: string; icon: React.ReactNode }> = [
    { id: 'schedule', label: 'Schedule', shortLabel: 'Schedule', icon: <CalendarClock className="w-4 h-4" /> },
    { id: 'budget', label: 'Budget', shortLabel: 'Budget', icon: <IndianRupee className="w-4 h-4" /> },
    { id: 'checklist', label: 'Checklist', shortLabel: 'Tasks', icon: <CheckSquare className="w-4 h-4" /> },
    { id: 'verification', label: 'Audit & Risks', shortLabel: 'Audit', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'trace', label: 'Activity Log', shortLabel: 'Trace', icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100">
      <div className="no-print flex min-h-screen">
        {/* ================================================================= */}
        {/* DESKTOP LEFT SIDEBAR NAVIGATION (lg+)                             */}
        {/* ================================================================= */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#080E1E] border-r border-slate-800/80 z-30">
          <div className="h-16 px-6 flex items-center border-b border-slate-800/80">
            <a
              href="#top"
              onClick={() => navigateSection('overview')}
              className="text-xl font-extrabold tracking-tight text-slate-50 font-display whitespace-nowrap"
            >
              TRIO
            </a>
          </div>

          <nav className="flex-1 px-3.5 py-5 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
            {sidebarItems.map((item) => {
              const active = activeSidebar === item.id;
              const disabled = item.id !== 'overview' && !plan;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => navigateSection(item.id)}
                  className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Sidebar Actions */}
          <div className="p-4 border-t border-slate-800/80 space-y-2">
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={isGenerating}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 text-cyan-200 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Load Sample Event
            </button>
            {plan && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handlePrintPlan}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0F172F] border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMarkdown}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-[#0F172F] border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.md</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* ================================================================= */}
        {/* MAIN CONTENT AREA                                                 */}
        {/* ================================================================= */}
        <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
          {/* Clean Top Bar (3-zone contract on mobile & desktop header) */}
          <header className="sticky top-0 z-20 bg-[#050914]/90 backdrop-blur-md border-b border-slate-800/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-6">
              <div className="flex items-center gap-3 min-w-0">
                <a
                  href="#top"
                  onClick={() => navigateSection('overview')}
                  className="lg:hidden text-lg font-extrabold tracking-tight text-slate-50 font-display whitespace-nowrap shrink-0"
                >
                  TRIO
                </a>
                <div className="hidden lg:flex items-center gap-2 text-sm text-slate-400 truncate">
                  <span className="text-slate-500">Workspace</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-slate-100 font-medium truncate">
                    {plan ? plan.mastermind.eventTitle : 'The Agentic Event Planner'}
                  </span>
                </div>
              </div>

              <div className="shrink-0">
                <button
                  type="button"
                  onClick={plan ? handlePrintPlan : handleLoadSample}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>{plan ? 'Print Plan' : 'Sample Event'}</span>
                </button>
              </div>
            </div>
          </header>

          {/* Main Dashboard Body */}
          <main
            id="top"
            ref={topSectionRef}
            className={`max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 sm:space-y-8 ${
              plan ? 'pb-24 md:pb-12' : 'pb-12'
            }`}
          >
            {/* Hero Title Block */}
            <div className="max-w-3xl space-y-1.5">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-50 [text-wrap:balance]">
                Plan verified events with three collaborating AI agents
              </h1>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                Separate server-side Gemini calls power Mastermind, Workhorse, and Devil&apos;s Advocate—backed by
                independent JavaScript budget &amp; overlap validation and up to two automated correction rounds.
              </p>
            </div>

            {/* Sample Event Separation Banner */}
            {plan?.isSample && (
              <div className="rounded-2xl bg-cyan-500/10 border border-cyan-500/30 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-cyan-100">
                  <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold text-cyan-200">Sample Demonstration Plan:</strong> Previewing a
                    college fest that demonstrates a 1-round revision loop. Submit your own Event Brief to run live
                    Gemini agents—sample data is never mixed with user plans.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearSample}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0A1022] border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/20 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Dismiss Sample</span>
                </button>
              </div>
            )}

            {/* API / Validation Error Banner */}
            {errorMessage && (
              <div
                role="alert"
                className="rounded-2xl bg-rose-500/10 border border-rose-500/35 px-4 py-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-rose-100">Could not complete event plan generation</div>
                    <p className="mt-0.5 text-rose-200/90">{errorMessage}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  aria-label="Dismiss error"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 1. Full-Width 3-Agent Visual Workflow Stage (Mastermind -> Workhorse -> Devil's Advocate) */}
            <AgentPipelineCards
              agentStatus={agentStatus}
              mastermind={liveMastermind}
              workhorse={liveWorkhorse}
              validation={liveValidation}
              auditor={liveAuditor}
              roundsExecuted={liveRounds}
              maxRevisionRounds={2}
            />

            {/* 2. Event Brief Form + Live Activity Stream Side-by-Side on Desktop */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
              <div className="xl:col-span-5 flex flex-col">
                <EventInputForm
                  isGenerating={isGenerating}
                  onGenerate={handleGeneratePlan}
                  onLoadSample={handleLoadSample}
                  onCancel={handleCancelGeneration}
                />
              </div>

              {/* Visible Real-Time Agent Activity Trace Panel */}
              <section className="xl:col-span-7 bg-[#0A1022] border border-slate-800/90 rounded-2xl p-5 sm:p-6 flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800/80">
                  <div>
                    <h2 className="text-lg font-bold text-slate-50 tracking-tight">Live Agent Activity Log</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Real-time trace of what each agent received, generated, and corrected
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-cyan-400 shrink-0">
                    {liveLog.length} event{liveLog.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {liveLog.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 space-y-2">
                    <Activity className="w-6 h-6 text-slate-600" />
                    <div className="text-sm font-medium text-slate-300">Waiting for agent execution</div>
                    <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                      Submit the Event Brief to stream live Mastermind, Workhorse, deterministic validator, and
                      Devil&apos;s Advocate events here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/75 overflow-y-auto max-h-[420px] pr-1">
                    {liveLog.map((entry) => {
                      const roleColor =
                        entry.agent === 'mastermind'
                          ? 'text-violet-300'
                          : entry.agent === 'workhorse'
                            ? 'text-cyan-300'
                            : entry.agent === 'devils_advocate'
                              ? 'text-rose-300'
                              : 'text-emerald-300';
                      const roleLabel =
                        entry.agent === 'mastermind'
                          ? '01. Mastermind'
                          : entry.agent === 'workhorse'
                            ? '02. Workhorse'
                            : entry.agent === 'devils_advocate'
                              ? "03. Devil's Advocate"
                              : 'JS Validator';

                      return (
                        <div key={entry.id} className="py-3.5 space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold ${roleColor}`}>{roleLabel}</span>
                              <span className="text-slate-600" aria-hidden="true">·</span>
                              <span className="text-slate-100 font-medium">{entry.title}</span>
                            </div>
                            <span className="font-mono tabular-nums text-slate-500">
                              R{entry.round}
                              {typeof entry.durationMs === 'number'
                                ? ` · ${entry.durationMs < 1000 ? `${entry.durationMs}ms` : `${(entry.durationMs / 1000).toFixed(1)}s`}`
                                : ''}
                            </span>
                          </div>
                          <div className="text-slate-400">
                            <span className="text-slate-300 font-medium">Received: </span>
                            {entry.received}
                          </div>
                          <div className="text-slate-300">
                            <span className="text-cyan-300 font-medium">Generated: </span>
                            {entry.generated}
                          </div>
                          {entry.corrected && (
                            <div className="text-amber-200/95">
                              <span className="text-amber-300 font-semibold">Corrected / Flagged: </span>
                              {entry.corrected}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* =============================================================== */}
            {/* COMPLETE EVENT PLAN WORKSPACE                                   */}
            {/* =============================================================== */}
            <div id="event-plan-section" ref={planSectionRef} className="space-y-6">
              {plan ? (
                <>
                  <PlanOverviewStrip plan={plan} completedChecklistCount={completedChecklistCount} />

                  <section className="bg-[#0A1022] border border-slate-800/90 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                      <div
                        role="tablist"
                        aria-label="Event plan views"
                        className="flex items-center gap-1.5 overflow-x-auto max-w-full"
                      >
                        {planTabs.map((tab) => {
                          const active = activeTab === tab.id;
                          const showAlertCount =
                            tab.id === 'verification' && plan.finalStatus === 'UNRESOLVED_ISSUES';
                          return (
                            <button
                              key={tab.id}
                              role="tab"
                              type="button"
                              aria-selected={active}
                              onClick={() => {
                                setActiveTab(tab.id);
                                setActiveSidebar(tab.id);
                              }}
                              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-violet-600 text-white'
                                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-slate-100'
                              }`}
                            >
                              {tab.icon}
                              <span>{tab.label}</span>
                              {showAlertCount && (
                                <span className="text-rose-300 font-mono text-xs">
                                  ({plan.unresolvedIssues.length})
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleDownloadMarkdown}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0F172F] hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download .md</span>
                        </button>
                        <button
                          type="button"
                          onClick={handlePrintPlan}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print / PDF</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-5 sm:p-6">
                      {activeTab === 'schedule' && <ScheduleTab plan={plan} />}
                      {activeTab === 'budget' && <BudgetTab plan={plan} />}
                      {activeTab === 'checklist' && (
                        <ChecklistTab
                          plan={plan}
                          checkedIds={checkedIds}
                          onToggleItem={handleToggleChecklist}
                          onResetAll={handleResetChecklist}
                        />
                      )}
                      {activeTab === 'verification' && <VerificationTab plan={plan} mode="full" />}
                      {activeTab === 'trace' && <VerificationTab plan={plan} mode="trace-only" />}
                    </div>
                  </section>
                </>
              ) : (
                !isGenerating && (
                  <section className="bg-[#0A1022] border border-slate-800/90 rounded-2xl p-8 sm:p-10 text-center space-y-3">
                    <h2 className="text-lg font-bold text-slate-100">Ready to architect your event</h2>
                    <p className="text-sm text-slate-400 max-w-xl mx-auto leading-relaxed">
                      Fill in your Event Brief above and click{' '}
                      <strong className="text-slate-200">Generate Event Plan</strong> to run Mastermind, Workhorse, and
                      Devil&apos;s Advocate live—or inspect the clearly labelled sample fest to explore the full
                      1-round revision loop.
                    </p>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleLoadSample}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 text-sm font-medium transition-colors cursor-pointer"
                      >
                        Preview Sample College Fest Plan
                      </button>
                    </div>
                  </section>
                )
              )}
            </div>
          </main>
        </div>
      </div>

      {/* ================================================================= */}
      {/* COMPACT MOBILE BOTTOM TAB BAR (< md, only when plan is active)    */}
      {/* ================================================================= */}
      {plan && (
        <nav
          aria-label="Mobile plan navigation"
          className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080E1E]/95 backdrop-blur-md border-t border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-5 h-14">
            {planTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setActiveSidebar(tab.id);
                    planSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* ================================================================= */}
      {/* PRINT-ONLY A4 DOSSIER                                             */}
      {/* ================================================================= */}
      {plan && <PrintPlanDocument plan={plan} checkedIds={checkedIds} />}
    </div>
  );
}
