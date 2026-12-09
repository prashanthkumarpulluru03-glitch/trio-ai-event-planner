import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  Loader2,
  XCircle,
} from 'lucide-react';
import type {
  AgentCardStatus,
  AgentStatusState,
  DevilsAdvocateOutput,
  MastermindOutput,
  ProgrammaticValidationReport,
  WorkhorseOutput,
} from '../shared/types.ts';
import { formatInr, formatMinutesAsDuration } from '../shared/validator.ts';

interface AgentPipelineCardsProps {
  agentStatus: AgentStatusState;
  mastermind: MastermindOutput | null;
  workhorse: WorkhorseOutput | null;
  validation: ProgrammaticValidationReport | null;
  auditor: DevilsAdvocateOutput | null;
  roundsExecuted: number;
  maxRevisionRounds: number;
}

const AGENT_PORTRAITS = {
  mastermind: '/assets/aistudio/1796799571633_7284fa8d.jpg',
  workhorse: '/assets/aistudio/1796799573581_45dc3dd2.jpg',
  devils_advocate: '/assets/aistudio/1796799569516_96e0d4e8.jpg',
};

function getStatusDisplay(status: AgentCardStatus): {
  label: string;
  textClass: string;
  progressPct: number;
  barClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'working':
      return {
        label: 'Active',
        textClass: 'text-cyan-300',
        progressPct: 68,
        barClass: 'bg-cyan-400',
        icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />,
      };
    case 'revising':
      return {
        label: 'Revising',
        textClass: 'text-amber-300',
        progressPct: 76,
        barClass: 'bg-amber-400',
        icon: <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />,
      };
    case 'completed':
      return {
        label: 'Completed',
        textClass: 'text-emerald-300',
        progressPct: 100,
        barClass: 'bg-emerald-400',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
      };
    case 'verified':
      return {
        label: 'Approved',
        textClass: 'text-emerald-300',
        progressPct: 100,
        barClass: 'bg-emerald-400',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />,
      };
    case 'rejected':
      return {
        label: 'Revision Sent',
        textClass: 'text-amber-300',
        progressPct: 100,
        barClass: 'bg-amber-400',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
      };
    case 'unresolved':
      return {
        label: 'Unapproved',
        textClass: 'text-rose-300',
        progressPct: 100,
        barClass: 'bg-rose-500',
        icon: <XCircle className="w-3.5 h-3.5 text-rose-400" />,
      };
    default:
      return {
        label: 'Standby',
        textClass: 'text-slate-400',
        progressPct: 0,
        barClass: 'bg-slate-700',
        icon: null,
      };
  }
}

export function AgentPipelineCards({
  agentStatus,
  mastermind,
  workhorse,
  validation,
  auditor,
  roundsExecuted,
  maxRevisionRounds,
}: AgentPipelineCardsProps) {
  const [expandedAgent, setExpandedAgent] = useState<'mastermind' | 'workhorse' | 'devils_advocate' | null>(null);

  const toggleExpand = (agent: 'mastermind' | 'workhorse' | 'devils_advocate') => {
    setExpandedAgent((prev) => (prev === agent ? null : agent));
  };

  const mmMeta = getStatusDisplay(agentStatus.mastermind.status);
  const whMeta = getStatusDisplay(agentStatus.workhorse.status);
  const daMeta = getStatusDisplay(agentStatus.devils_advocate.status);

  const isRevisionActive =
    agentStatus.workhorse.status === 'revising' ||
    agentStatus.devils_advocate.status === 'rejected' ||
    roundsExecuted > 0;

  return (
    <section
      id="agents-pipeline"
      className="bg-[#0A1022] border border-slate-800/90 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-50 tracking-tight">
            Multi-Agent Orchestration Workflow
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Three separate server-side Gemini calls connected with independent deterministic validation and up to{' '}
            {maxRevisionRounds} correction rounds.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
          <span>Rounds executed: {roundsExecuted}/{maxRevisionRounds}</span>
          {auditor && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={
                  auditor.risk_level === 'high'
                    ? 'text-rose-400 font-semibold'
                    : auditor.risk_level === 'medium'
                      ? 'text-amber-300 font-semibold'
                      : 'text-emerald-300 font-semibold'
                }
              >
                Risk: {auditor.risk_level.toUpperCase()}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Connected 3-Node Visual Agent Flow */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr_auto_1fr] gap-4 xl:gap-3 items-stretch">
        {/* ============================================================== */}
        {/* NODE 01: MASTERMIND                                            */}
        {/* ============================================================== */}
        <article
          className={`rounded-2xl bg-[#0F172F] border transition-colors p-4 sm:p-5 flex flex-col justify-between ${
            agentStatus.mastermind.status === 'working'
              ? 'border-violet-400/70'
              : 'border-violet-500/25 hover:border-violet-500/45'
          }`}
        >
          <div className="space-y-4">
            {/* Portrait + Identity Header */}
            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden border border-violet-500/40 bg-[#120C29] shrink-0">
                <img
                  src={AGENT_PORTRAITS.mastermind}
                  alt="Mastermind AI Strategist"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-violet-300">01. MASTERMIND</span>
                  <span className={`flex items-center gap-1 text-xs font-medium whitespace-nowrap ${mmMeta.textClass}`}>
                    {mmMeta.icon}
                    <span>{mmMeta.label}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Breaks the event into steps, analyses requirements and assigns tasks to the Workhorse.
                </p>
              </div>
            </div>

            {/* Stage Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    agentStatus.mastermind.status === 'working' ? 'bg-violet-400 animate-pulse' : 'bg-violet-500'
                  }`}
                  style={{ width: `${mmMeta.progressPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-400 leading-snug">{agentStatus.mastermind.message}</div>
            </div>

            {/* Live Structured Output Summary */}
            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Input</span>
                <span className="text-slate-200 font-medium">Event Details</span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Output</span>
                <span className="font-mono tabular-nums text-violet-200">
                  {mastermind ? `${mastermind.workStreams.length} streams · ${mastermind.keyAssumptions.length} assumptions` : 'Awaiting run'}
                </span>
              </div>
              {mastermind && (
                <div className="flex items-center justify-between text-slate-400">
                  <span>Window</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {mastermind.recommendedStartTime}–{mastermind.recommendedEndTime}
                  </span>
                </div>
              )}
            </div>
          </div>

          {mastermind && (
            <div className="mt-4 pt-3 border-t border-slate-800/70">
              <button
                type="button"
                onClick={() => toggleExpand('mastermind')}
                className="w-full min-h-[36px] flex items-center justify-between text-xs font-medium text-violet-300 hover:text-violet-200 transition-colors cursor-pointer"
              >
                <span>{expandedAgent === 'mastermind' ? 'Hide Mastermind JSON brief' : 'Inspect Mastermind output'}</span>
                {expandedAgent === 'mastermind' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {expandedAgent === 'mastermind' && (
                <div className="mt-2.5 space-y-2 text-xs text-slate-300">
                  <p className="leading-relaxed">{mastermind.strategicBrief}</p>
                  <div className="text-slate-400">
                    <span className="text-slate-200 font-medium">Directive to Workhorse: </span>
                    {mastermind.instructionsForWorkhorse}
                  </div>
                </div>
              )}
            </div>
          )}
        </article>

        {/* CONNECTOR 1 -> 2 */}
        <div className="flex xl:flex-col items-center justify-center py-0.5 xl:py-0 gap-1 text-slate-500">
          <div className="hidden xl:flex flex-col items-center gap-1.5">
            <span className="text-[10px] font-mono text-violet-300/80 whitespace-nowrap">JSON</span>
            <div
              className={`w-8 h-0.5 rounded-full ${
                mastermind ? 'bg-gradient-to-r from-violet-500 to-cyan-400' : 'bg-slate-800'
              }`}
            />
            <ArrowRight className={`w-4 h-4 ${mastermind ? 'text-cyan-400' : 'text-slate-700'}`} />
          </div>
          <div className="flex xl:hidden items-center gap-1.5 text-[11px] font-mono">
            <ArrowDown className={`w-4 h-4 ${mastermind ? 'text-cyan-400' : 'text-slate-700'}`} />
            <span className="text-slate-500">Task breakdown &amp; instructions JSON</span>
          </div>
        </div>

        {/* ============================================================== */}
        {/* NODE 02: WORKHORSE                                             */}
        {/* ============================================================== */}
        <article
          className={`rounded-2xl bg-[#0F172F] border transition-colors p-4 sm:p-5 flex flex-col justify-between ${
            agentStatus.workhorse.status === 'working' || agentStatus.workhorse.status === 'revising'
              ? 'border-cyan-400/75'
              : 'border-cyan-500/25 hover:border-cyan-500/45'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3.5">
              {/* Studio-lit cool cyan medallion so Workhorse's light-backdrop portrait looks crisp & cohesive */}
              <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden border border-cyan-400/45 bg-gradient-to-b from-slate-100 to-cyan-50 p-0.5 shrink-0">
                <img
                  src={AGENT_PORTRAITS.workhorse}
                  alt="Workhorse AI Execution Planner"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-cyan-300">02. WORKHORSE</span>
                  <span className={`flex items-center gap-1 text-xs font-medium whitespace-nowrap ${whMeta.textClass}`}>
                    {whMeta.icon}
                    <span>{whMeta.label}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Creates the schedule, allocates the budget and prepares the checklist.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    agentStatus.workhorse.status === 'revising'
                      ? 'bg-amber-400 animate-pulse'
                      : agentStatus.workhorse.status === 'working'
                        ? 'bg-cyan-400 animate-pulse'
                        : 'bg-cyan-500'
                  }`}
                  style={{ width: `${whMeta.progressPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-400 leading-snug">{agentStatus.workhorse.message}</div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Input</span>
                <span className="text-slate-200 font-medium">
                  {roundsExecuted > 0 ? `Mastermind + Rev ${roundsExecuted} fixes` : 'Details + Mastermind JSON'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>Allocated</span>
                <span className="font-mono tabular-nums text-cyan-200">
                  {validation ? `${formatInr(validation.allocatedTotalInr)} (${validation.allocatedPercent}%)` : 'Awaiting run'}
                </span>
              </div>
              {workhorse && validation && (
                <div className="flex items-center justify-between text-slate-400">
                  <span>Deliverables</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {workhorse.schedule.length} slots · {formatMinutesAsDuration(validation.scheduleDurationMinutes)} · {workhorse.checklist.length} tasks
                  </span>
                </div>
              )}
            </div>
          </div>

          {workhorse && (
            <div className="mt-4 pt-3 border-t border-slate-800/70">
              <button
                type="button"
                onClick={() => toggleExpand('workhorse')}
                className="w-full min-h-[36px] flex items-center justify-between text-xs font-medium text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer"
              >
                <span>{expandedAgent === 'workhorse' ? 'Hide Workhorse summary' : 'Inspect Workhorse output'}</span>
                {expandedAgent === 'workhorse' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {expandedAgent === 'workhorse' && (
                <div className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                  <p>
                    <span className="text-slate-100 font-medium">Venue: </span>
                    {workhorse.overview.venueRecommendation}
                  </p>
                  <p className="text-slate-400">{workhorse.overview.perGuestEstimateNote}</p>
                </div>
              )}
            </div>
          )}
        </article>

        {/* CONNECTOR 2 -> 3 */}
        <div className="flex xl:flex-col items-center justify-center py-0.5 xl:py-0 gap-1 text-slate-500">
          <div className="hidden xl:flex flex-col items-center gap-1.5">
            <span className="text-[10px] font-mono text-cyan-300/80 whitespace-nowrap">JS Check</span>
            <div
              className={`w-8 h-0.5 rounded-full ${
                workhorse ? 'bg-gradient-to-r from-cyan-400 to-rose-400' : 'bg-slate-800'
              }`}
            />
            <ArrowRight className={`w-4 h-4 ${workhorse ? 'text-rose-400' : 'text-slate-700'}`} />
          </div>
          <div className="flex xl:hidden items-center gap-1.5 text-[11px] font-mono">
            <ArrowDown className={`w-4 h-4 ${workhorse ? 'text-rose-400' : 'text-slate-700'}`} />
            <span className="text-slate-500">Actual output + deterministic JS check</span>
          </div>
        </div>

        {/* ============================================================== */}
        {/* NODE 03: DEVIL'S ADVOCATE                                      */}
        {/* ============================================================== */}
        <article
          className={`rounded-2xl bg-[#0F172F] border transition-colors p-4 sm:p-5 flex flex-col justify-between ${
            agentStatus.devils_advocate.status === 'working'
              ? 'border-rose-400/75'
              : agentStatus.devils_advocate.status === 'verified'
                ? 'border-emerald-500/40'
                : 'border-rose-500/30 hover:border-rose-500/50'
          }`}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl overflow-hidden border border-rose-500/45 bg-[#1B0911] shrink-0">
                <img
                  src={AGENT_PORTRAITS.devils_advocate}
                  alt="Devil's Advocate AI Quality Auditor"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-rose-300">03. DEVIL&apos;S ADVOCATE</span>
                  <span className={`flex items-center gap-1 text-xs font-medium whitespace-nowrap ${daMeta.textClass}`}>
                    {daMeta.icon}
                    <span>{daMeta.label}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                  Finds budget mistakes, schedule conflicts, missing tasks and risks. Sends corrections back for revision.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-slate-800/90 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    agentStatus.devils_advocate.status === 'working'
                      ? 'bg-rose-400 animate-pulse'
                      : daMeta.barClass
                  }`}
                  style={{ width: `${daMeta.progressPct}%` }}
                />
              </div>
              <div className="text-xs text-slate-400 leading-snug">{agentStatus.devils_advocate.message}</div>
            </div>

            <div className="pt-3 border-t border-slate-800/80 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>approved</span>
                <span
                  className={`font-mono font-semibold ${
                    !auditor
                      ? 'text-slate-500'
                      : auditor.approved
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                  }`}
                >
                  {auditor ? String(auditor.approved) : 'pending'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>risk_level</span>
                <span
                  className={`font-mono font-semibold ${
                    !auditor
                      ? 'text-slate-500'
                      : auditor.risk_level === 'high'
                        ? 'text-rose-400'
                        : auditor.risk_level === 'medium'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                  }`}
                >
                  {auditor ? auditor.risk_level : 'pending'}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span>issues / corrections</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {auditor && validation
                    ? `${auditor.issues.length + validation.criticalErrors.length} issues · ${auditor.corrections.length} fixes`
                    : 'Awaiting audit'}
                </span>
              </div>
            </div>
          </div>

          {auditor && (
            <div className="mt-4 pt-3 border-t border-slate-800/70">
              <button
                type="button"
                onClick={() => toggleExpand('devils_advocate')}
                className="w-full min-h-[36px] flex items-center justify-between text-xs font-medium text-rose-300 hover:text-rose-200 transition-colors cursor-pointer"
              >
                <span>{expandedAgent === 'devils_advocate' ? 'Hide audit details' : 'Inspect audit verdict'}</span>
                {expandedAgent === 'devils_advocate' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {expandedAgent === 'devils_advocate' && (
                <div className="mt-2.5 space-y-2 text-xs text-slate-300">
                  <p className="leading-relaxed">{auditor.summary}</p>
                  {auditor.corrections.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1 text-amber-200/90">
                      {auditor.corrections.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </article>
      </div>

      {/* Revision Feedback Loop Track (Devil's Advocate -> Workhorse) */}
      <div
        className={`rounded-xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
          isRevisionActive
            ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            : 'bg-[#080E1E] border-slate-800/80 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2">
          <CornerDownLeft className={`w-3.5 h-3.5 shrink-0 ${isRevisionActive ? 'text-amber-300' : 'text-slate-500'}`} />
          <span>
            {roundsExecuted > 0
              ? `Revision loop engaged: Devil's Advocate returned corrections to Workhorse (${roundsExecuted} revision round${roundsExecuted > 1 ? 's' : ''} executed).`
              : 'Automatic revision loop: If approved is false or deterministic JS validation fails, corrections route back to Workhorse (max 2 rounds).'}
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-300 shrink-0">
          JS Math: {validation ? (validation.isValid ? 'PASSED' : `${validation.criticalErrors.length} DEFECT(S)`) : 'READY'}
        </span>
      </div>
    </section>
  );
}
