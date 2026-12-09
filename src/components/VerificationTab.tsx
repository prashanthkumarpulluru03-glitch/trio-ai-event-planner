import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { AgentRole, EventPlanResult } from '../shared/types.ts';
import { formatInr } from '../shared/validator.ts';

interface VerificationTabProps {
  plan: EventPlanResult;
  mode?: 'full' | 'trace-only';
}

const AGENT_NAMES: Record<AgentRole, string> = {
  mastermind: '01. Mastermind',
  workhorse: '02. Workhorse',
  devils_advocate: "03. Devil's Advocate",
  validator: 'JS Validator',
};

const AGENT_COLORS: Record<AgentRole, string> = {
  mastermind: 'text-violet-300',
  workhorse: 'text-cyan-300',
  devils_advocate: 'text-rose-300',
  validator: 'text-emerald-300',
};

function formatTimeStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function VerificationTab({ plan, mode = 'full' }: VerificationTabProps) {
  const {
    programmaticValidation: val,
    finalAuditorOutput,
    revisionHistory,
    finalStatus,
    unresolvedIssues,
    allWarnings,
    workhorse,
    mastermind,
    activityLog,
  } = plan;

  const deterministicChecks = [
    {
      label: 'Total allocated INR within user budget ceiling',
      passed: val.allocatedTotalInr <= val.totalBudgetInr && val.allocatedTotalInr > 0,
      detail: `${formatInr(val.allocatedTotalInr)} / ${formatInr(val.totalBudgetInr)}`,
    },
    {
      label: 'Zero negative or zero-value budget line items',
      passed: !val.criticalErrors.some((e) => e.id.startsWith('prog-budget-invalid-amt')),
      detail: `${val.computedBudgetRows.length} itemized categories`,
    },
    {
      label: 'Strict ascending chronological ordering',
      passed: val.chronologicalOrderValid,
      detail: `${workhorse.schedule.length} time blocks`,
    },
    {
      label: 'Zero overlapping schedule activities',
      passed: val.overlaps.length === 0,
      detail: `${val.overlaps.length} overlap(s)`,
    },
    {
      label: 'Setup, Break/Buffer, and Cleanup blocks present',
      passed: val.hasSetupBlock && val.hasCleanupBlock && (val.hasBreakBlock || val.scheduleDurationMinutes < 180),
      detail: `Setup: ${val.hasSetupBlock ? 'Yes' : 'No'} · Break: ${val.hasBreakBlock ? 'Yes' : 'No'} · Cleanup: ${val.hasCleanupBlock ? 'Yes' : 'No'}`,
    },
  ];

  const renderActivityTrace = () => (
    <div id="audit-log-section" className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-100">
          Transparent Agent Activity Trace (Received → Generated → Corrected)
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Every entry reflects a genuine server-side Gemini call or deterministic JavaScript validation pass.
        </p>
      </div>

      <div className="divide-y divide-slate-800/80">
        {activityLog.map((entry) => (
          <div key={entry.id} className="py-4 first:pt-1 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className={`font-semibold ${AGENT_COLORS[entry.agent]}`}>
                  {AGENT_NAMES[entry.agent]}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-medium text-slate-100">{entry.title}</span>
              </div>
              <div className="flex items-center gap-x-2 font-mono tabular-nums text-slate-500">
                <span>Round {entry.round}</span>
                {typeof entry.durationMs === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{entry.durationMs < 1000 ? `${entry.durationMs}ms` : `${(entry.durationMs / 1000).toFixed(1)}s`}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>{formatTimeStamp(entry.timestamp)}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-0.5">
              <div className="text-slate-400 leading-relaxed">
                <span className="text-slate-200 font-medium">Received: </span>
                {entry.received}
              </div>
              <div className="text-slate-300 leading-relaxed">
                <span className="text-cyan-300 font-medium">Generated: </span>
                {entry.generated}
              </div>
            </div>

            {entry.corrected && (
              <div className="text-amber-200/95 leading-relaxed pt-0.5">
                <span className="text-amber-300 font-semibold">Corrected / Flagged: </span>
                {entry.corrected}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  if (mode === 'trace-only') {
    return renderActivityTrace();
  }

  return (
    <div className="space-y-8">
      {/* 1. Devil's Advocate Structured Audit Summary */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <h3 className="text-base font-bold text-slate-100">Devil&apos;s Advocate Structured Audit</h3>
            <p className="text-sm text-slate-300 leading-relaxed">{finalAuditorOutput.summary}</p>
          </div>
          <div className="flex flex-col sm:items-end gap-1 shrink-0 font-mono text-xs">
            <div
              className={`flex items-center gap-1.5 text-sm font-semibold ${
                finalStatus === 'VERIFIED'
                  ? 'text-emerald-400'
                  : finalStatus === 'VERIFIED_WITH_WARNINGS'
                    ? 'text-cyan-300'
                    : 'text-rose-400'
              }`}
            >
              {finalStatus === 'UNRESOLVED_ISSUES' ? (
                <XCircle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>approved: {String(finalAuditorOutput.approved)}</span>
            </div>
            <div className="text-slate-400">
              risk_level:{' '}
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
              {' · '}
              {finalAuditorOutput.issues.length} issue(s) · {finalAuditorOutput.corrections.length} correction(s)
            </div>
          </div>
        </div>

        {/* Unresolved Critical Issues */}
        {unresolvedIssues.length > 0 && (
          <div
            role="alert"
            className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                {unresolvedIssues.length} Unresolved Critical Issue{unresolvedIssues.length > 1 ? 's' : ''} After{' '}
                {plan.roundsExecuted} Revision Round{plan.roundsExecuted !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="divide-y divide-rose-500/20">
              {unresolvedIssues.map((issue) => (
                <div key={issue.id} className="py-2.5 first:pt-0 last:pb-0 text-xs space-y-1">
                  <div className="text-rose-200 font-medium">
                    [{issue.area}] {issue.description}
                  </div>
                  <div className="text-rose-300/90">
                    Correction directive: {issue.correctionInstruction}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Non-Critical Warnings */}
        {allWarnings.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{allWarnings.length} Advisory Note{allWarnings.length > 1 ? 's' : ''}</span>
            </div>
            <div className="divide-y divide-amber-500/20">
              {allWarnings.map((warn) => (
                <div key={warn.id} className="py-2 first:pt-0 last:pb-0 text-xs space-y-1">
                  <div className="text-amber-100">{warn.description}</div>
                  <div className="text-amber-300/90">Suggestion: {warn.correctionInstruction}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Deterministic Programmatic Validation Matrix */}
      <div className="pt-6 border-t border-slate-800/80 space-y-3">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-cyan-400" />
          <h3 className="text-base font-bold text-slate-100">Independent Deterministic JavaScript Checks</h3>
        </div>
        <div className="divide-y divide-slate-800/80">
          {deterministicChecks.map((check, idx) => (
            <div key={idx} className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex items-center gap-2.5">
                {check.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="text-slate-200">{check.label}</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">{check.detail}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Round-by-Round Revision Loop Trace */}
      <div className="pt-6 border-t border-slate-800/80 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-100">Revision Loop History (Max 2 Correction Rounds)</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Tracks each draft, deterministic calculation, audit decision, and correction directive returned to Workhorse.
          </p>
        </div>

        <div className="divide-y divide-slate-800/80">
          {revisionHistory.map((rec) => {
            const roundLabel = rec.round === 0 ? 'Initial Draft (Round 0)' : `Revision Round ${rec.round}`;
            const approved = rec.auditorOutput.approved && rec.combinedCriticalCount === 0;
            return (
              <div key={rec.round} className="py-4 first:pt-1 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-100">{roundLabel}</div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums">
                    <span className="text-slate-300">
                      Spend: {formatInr(rec.programmaticReport.allocatedTotalInr)}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      Overlaps: {rec.programmaticReport.overlaps.length}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      risk_level: {rec.auditorOutput.risk_level}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={approved ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                      approved: {String(approved)}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{rec.auditorOutput.summary}</p>
                {rec.auditorOutput.issues.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-xs font-medium text-slate-300">Detected Issues:</div>
                    <ul className="space-y-1 text-xs text-slate-400 list-disc pl-4">
                      {rec.auditorOutput.issues.map((issue) => (
                        <li key={issue.id}>
                          <span className={issue.severity === 'critical' ? 'text-rose-300 font-medium' : 'text-amber-300 font-medium'}>
                            {issue.severity} ({issue.area}):
                          </span>{' '}
                          {issue.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {rec.auditorOutput.corrections.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-xs font-medium text-amber-300">Corrections Sent to Workhorse:</div>
                    <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                      {rec.auditorOutput.corrections.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Expected Event Risks & Mitigations */}
      <div className="pt-6 border-t border-slate-800/80 space-y-4">
        <h3 className="text-base font-bold text-slate-100">Expected Event Risks &amp; Mitigations</h3>
        <div className="divide-y divide-slate-800/80">
          {workhorse.risks.map((item) => (
            <div key={item.id} className="py-3.5 first:pt-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-slate-100">{item.risk}</div>
                <div className="text-xs text-slate-400">
                  Severity:{' '}
                  <span
                    className={
                      item.severity === 'high'
                        ? 'text-rose-300 font-medium'
                        : item.severity === 'medium'
                          ? 'text-amber-300 font-medium'
                          : 'text-slate-300'
                    }
                  >
                    {item.severity}
                  </span>{' '}
                  · Likelihood: <span className="text-slate-300">{item.likelihood}</span>
                </div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                <span className="text-cyan-300 font-medium">Mitigation: </span>
                {item.mitigation}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Mastermind Assumptions */}
      <div className="pt-6 border-t border-slate-800/80 space-y-3">
        <h3 className="text-base font-bold text-slate-100">Mastermind Planning Assumptions</h3>
        <ul className="space-y-2 text-sm text-slate-300 list-disc pl-5">
          {mastermind.keyAssumptions.map((assumption, idx) => (
            <li key={idx}>{assumption}</li>
          ))}
        </ul>
      </div>

      {/* 6. Full Activity Trace */}
      <div className="pt-6 border-t border-slate-800/80">{renderActivityTrace()}</div>
    </div>
  );
}
