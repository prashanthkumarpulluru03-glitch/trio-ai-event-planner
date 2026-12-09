import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { EventPlanResult } from '../shared/types.ts';
import { formatInr, formatMinutesAsDuration } from '../shared/validator.ts';

interface PlanOverviewStripProps {
  plan: EventPlanResult;
  completedChecklistCount: number;
}

function formatDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function MiniProgressRing({
  percent,
  strokeClass,
}: {
  percent: number;
  strokeClass: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="22" cy="22" r={r} fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-800" />
      <circle
        cx="22"
        cy="22"
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className={`${strokeClass} transition-all duration-500`}
      />
    </svg>
  );
}

export function PlanOverviewStrip({ plan, completedChecklistCount }: PlanOverviewStripProps) {
  const { input, mastermind, workhorse, programmaticValidation: val, finalStatus, finalAuditorOutput } = plan;

  const isOverBudget = val.remainingReserveInr < 0;
  const checklistPct =
    workhorse.checklist.length > 0 ? Math.round((completedChecklistCount / workhorse.checklist.length) * 100) : 0;

  const statusMeta =
    finalStatus === 'VERIFIED'
      ? {
          label: 'Approved',
          sub: plan.roundsExecuted === 0 ? 'Initial audit pass' : `Approved · Rev ${plan.roundsExecuted}`,
          textClass: 'text-emerald-400',
          icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
        }
      : finalStatus === 'VERIFIED_WITH_WARNINGS'
        ? {
            label: 'Approved · Notes',
            sub: `0 critical · ${plan.allWarnings.length} note(s)`,
            textClass: 'text-cyan-300',
            icon: <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />,
          }
        : {
            label: 'Unverified',
            sub: `${plan.unresolvedIssues.length} critical remain`,
            textClass: 'text-rose-400',
            icon: <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />,
          };

  return (
    <section
      id="event-plan-overview"
      className="bg-[#0A1022] border border-slate-800/90 rounded-2xl p-5 sm:p-6 space-y-6"
    >
      {/* Top Event Title & Summary */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className="text-violet-300 font-medium">{input.eventType}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatDisplayDate(input.eventDate)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {mastermind.recommendedStartTime}–{mastermind.recommendedEndTime} ({formatMinutesAsDuration(val.scheduleDurationMinutes)})
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-50 tracking-tight [text-wrap:balance]">
            {mastermind.eventTitle}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">{workhorse.overview.summary}</p>
        </div>

        <div className="lg:text-right shrink-0 space-y-1">
          <div className="text-xs text-slate-400">Recommended Venue</div>
          <div className="text-sm font-medium text-slate-200 max-w-xs lg:ml-auto">
            {workhorse.overview.venueRecommendation}
          </div>
          <div className="text-xs text-slate-400">Theme: {workhorse.overview.theme}</div>
        </div>
      </div>

      {/* 4-Column Executive KPI Row with Real Data-Driven Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-y-5 gap-x-6 pt-5 border-t border-slate-800/80">
        {/* KPI 1: Allocated Budget */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Allocated Spend</div>
            <div
              className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                isOverBudget ? 'text-rose-400' : 'text-slate-50'
              }`}
            >
              {formatInr(val.allocatedTotalInr)}
            </div>
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
              {val.allocatedPercent}% of {formatInr(val.totalBudgetInr)}
            </div>
          </div>
          <MiniProgressRing
            percent={val.allocatedPercent}
            strokeClass={isOverBudget ? 'text-rose-500' : 'text-violet-500'}
          />
        </div>

        {/* KPI 2: Contingency Reserve */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Remaining Reserve</div>
            <div
              className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                isOverBudget
                  ? 'text-rose-400'
                  : val.reservePercent < 5
                    ? 'text-amber-300'
                    : 'text-cyan-300'
              }`}
            >
              {formatInr(val.remainingReserveInr)}
            </div>
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-400 flex items-center gap-1">
              {isOverBudget && <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
              <span>{isOverBudget ? 'Over ceiling' : `${val.reservePercent}% buffer · ${formatInr(val.perGuestAllocatedInr)}/guest`}</span>
            </div>
          </div>
          <MiniProgressRing
            percent={isOverBudget ? 100 : Math.min(100, val.reservePercent * 5)}
            strokeClass={isOverBudget ? 'text-rose-500' : 'text-cyan-400'}
          />
        </div>

        {/* KPI 3: Guest Scale & Checklist Progress */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Guests &amp; Readiness</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-50">
              {input.guestCount.toLocaleString('en-IN')} <span className="text-sm font-normal text-slate-400">guests</span>
            </div>
            <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
              Checklist: {completedChecklistCount}/{workhorse.checklist.length} ({checklistPct}%)
            </div>
          </div>
          <MiniProgressRing percent={checklistPct} strokeClass="text-emerald-400" />
        </div>

        {/* KPI 4: Devil's Advocate Audit & Risk Level */}
        <div className="flex flex-col justify-center">
          <div className="text-xs text-slate-400">Audit Verdict &amp; Risk</div>
          <div className={`mt-1 flex items-center gap-1.5 text-lg font-bold ${statusMeta.textClass}`}>
            {statusMeta.icon}
            <span className="truncate">{statusMeta.label}</span>
          </div>
          <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-400">
            {statusMeta.sub} · Risk:{' '}
            <span
              className={
                finalAuditorOutput.risk_level === 'high'
                  ? 'text-rose-400 font-semibold'
                  : finalAuditorOutput.risk_level === 'medium'
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-300 font-semibold'
              }
            >
              {finalAuditorOutput.risk_level}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
