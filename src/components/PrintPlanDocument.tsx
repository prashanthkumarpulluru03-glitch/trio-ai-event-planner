import React from 'react';
import type { EventPlanResult } from '../shared/types.ts';
import { formatInr, formatMinutesAsDuration } from '../shared/validator.ts';

interface PrintPlanDocumentProps {
  plan: EventPlanResult;
  checkedIds: Record<string, boolean>;
}

export function buildMarkdownExport(plan: EventPlanResult, checkedIds: Record<string, boolean>): string {
  const { input, mastermind, workhorse, programmaticValidation: val, finalStatus, finalAuditorOutput } = plan;

  const lines: string[] = [
    `# ${mastermind.eventTitle}`,
    plan.isSample ? '> **Note:** Sample Demonstration Plan generated for walkthrough purposes.' : '',
    '',
    `**Event Type:** ${input.eventType}  `,
    `**Event Date:** ${input.eventDate}  `,
    `**Guests:** ${input.guestCount}  `,
    `**Total Budget:** ${formatInr(val.totalBudgetInr)}  `,
    `**Allocated Spend:** ${formatInr(val.allocatedTotalInr)} (${val.allocatedPercent}%)  `,
    `**Remaining Reserve:** ${formatInr(val.remainingReserveInr)} (${val.reservePercent}%)  `,
    `**Audit Status:** ${finalStatus} · approved: ${finalAuditorOutput.approved} · risk_level: ${finalAuditorOutput.risk_level} (${plan.roundsExecuted} revision round(s))`,
    '',
    '## 1. Event Overview',
    workhorse.overview.summary,
    `- **Theme:** ${workhorse.overview.theme}`,
    `- **Venue Recommendation:** ${workhorse.overview.venueRecommendation}`,
    `- **Per-Guest Note:** ${workhorse.overview.perGuestEstimateNote}`,
    '',
    '## 2. Chronological Schedule',
    '| Time | Activity | Category | Owner | Details |',
    '| --- | --- | --- | --- | --- |',
    ...workhorse.schedule.map(
      (s) => `| ${s.startTime}–${s.endTime} | ${s.title} | ${s.category} | ${s.owner} | ${s.description.replace(/\|/g, '/')} |`
    ),
    '',
    '## 3. Budget Breakdown (INR)',
    '| Category | Priority | Share | Amount (INR) | Rationale |',
    '| --- | --- | --- | --- | --- |',
    ...val.computedBudgetRows.map(
      (b) => `| ${b.category} | ${b.priority} | ${b.computedPercentOfTotal.toFixed(1)}% | ${formatInr(b.amountInr)} | ${b.rationale.replace(/\|/g, '/')} |`
    ),
    `| **Total Allocated** | | **${val.allocatedPercent.toFixed(1)}%** | **${formatInr(val.allocatedTotalInr)}** | |`,
    `| **Remaining Reserve** | | **${val.reservePercent.toFixed(1)}%** | **${formatInr(val.remainingReserveInr)}** | |`,
    `| **Total Budget Ceiling** | | **100.0%** | **${formatInr(val.totalBudgetInr)}** | |`,
    '',
    '## 4. Preparation Checklist',
    ...workhorse.checklist.map(
      (c) => `- [${checkedIds[c.id] ? 'x' : ' '}] **${c.task}** (${c.deadlineLabel} · ${c.priority} priority · ${c.owner})`
    ),
    '',
    '## 5. Risks & Mitigations',
    ...workhorse.risks.map(
      (r) => `- **${r.risk}** (Severity: ${r.severity}, Likelihood: ${r.likelihood}) — *Mitigation:* ${r.mitigation}`
    ),
    '',
    '## 6. Final Audit Summary',
    finalAuditorOutput.summary,
  ];

  if (plan.unresolvedIssues.length > 0) {
    lines.push('', '### Unresolved Critical Issues');
    for (const issue of plan.unresolvedIssues) {
      lines.push(`- **[${issue.area}]** ${issue.description} *(Correction: ${issue.correctionInstruction})*`);
    }
  }

  return lines.filter((line) => line !== undefined).join('\n');
}

export function PrintPlanDocument({ plan, checkedIds }: PrintPlanDocumentProps) {
  const { input, mastermind, workhorse, programmaticValidation: val, finalStatus, finalAuditorOutput } = plan;

  return (
    <div className="hidden print-only text-slate-900 bg-white space-y-6">
      <div className="border-b-2 border-slate-900 pb-4">
        <div className="text-xs font-semibold tracking-wide text-slate-600">
          TRIO – THE AGENTIC EVENT PLANNER {plan.isSample ? '· SAMPLE DEMONSTRATION PLAN' : ''}
        </div>
        <h1 className="text-2xl font-bold text-slate-950 mt-1">{mastermind.eventTitle}</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700 font-mono">
          <span>Type: {input.eventType}</span>
          <span>Date: {input.eventDate}</span>
          <span>Guests: {input.guestCount}</span>
          <span>Total Budget: {formatInr(val.totalBudgetInr)}</span>
          <span>Status: {finalStatus} (approved: {String(finalAuditorOutput.approved)}, risk: {finalAuditorOutput.risk_level})</span>
        </div>
      </div>

      <div className="print-break-avoid space-y-2">
        <h2 className="text-base font-bold text-slate-950 border-b border-slate-300 pb-1">1. Event Overview</h2>
        <p className="text-xs leading-relaxed text-slate-800">{workhorse.overview.summary}</p>
        <div className="grid grid-cols-3 gap-4 pt-2 text-xs">
          <div>
            <div className="text-slate-500">Allocated Spend</div>
            <div className="font-mono font-bold text-slate-950">
              {formatInr(val.allocatedTotalInr)} ({val.allocatedPercent}%)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Remaining Reserve</div>
            <div className="font-mono font-bold text-slate-950">
              {formatInr(val.remainingReserveInr)} ({val.reservePercent}%)
            </div>
          </div>
          <div>
            <div className="text-slate-500">Schedule Duration</div>
            <div className="font-mono font-bold text-slate-950">
              {mastermind.recommendedStartTime}–{mastermind.recommendedEndTime} (
              {formatMinutesAsDuration(val.scheduleDurationMinutes)})
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <h2 className="text-base font-bold text-slate-950 border-b border-slate-300 pb-1">2. Chronological Schedule</h2>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-400 text-left">
              <th className="py-1.5 pr-3 font-semibold">Time</th>
              <th className="py-1.5 pr-3 font-semibold">Activity</th>
              <th className="py-1.5 pr-3 font-semibold">Category</th>
              <th className="py-1.5 font-semibold">Owner &amp; Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {workhorse.schedule.map((item) => (
              <tr key={item.id} className="print-break-avoid">
                <td className="py-2 pr-3 font-mono whitespace-nowrap align-top">
                  {item.startTime}–{item.endTime}
                </td>
                <td className="py-2 pr-3 font-semibold align-top">{item.title}</td>
                <td className="py-2 pr-3 capitalize align-top">{item.category}</td>
                <td className="py-2 align-top">
                  <div className="font-medium">{item.owner}</div>
                  <div className="text-slate-600">{item.description}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="print-break-avoid space-y-2">
        <h2 className="text-base font-bold text-slate-950 border-b border-slate-300 pb-1">
          3. Budget Breakdown (INR)
        </h2>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-400 text-left">
              <th className="py-1.5 pr-3 font-semibold">Category</th>
              <th className="py-1.5 pr-3 font-semibold">Rationale</th>
              <th className="py-1.5 px-2 text-right font-semibold">Share</th>
              <th className="py-1.5 pl-2 text-right font-semibold">Amount (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {val.computedBudgetRows.map((row) => (
              <tr key={row.id}>
                <td className="py-1.5 pr-3 font-medium align-top">{row.category}</td>
                <td className="py-1.5 pr-3 text-slate-700 align-top">{row.rationale}</td>
                <td className="py-1.5 px-2 text-right font-mono align-top">{row.computedPercentOfTotal.toFixed(1)}%</td>
                <td className="py-1.5 pl-2 text-right font-mono font-semibold align-top">{formatInr(row.amountInr)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-slate-700 font-mono">
            <tr>
              <td className="pt-2 font-bold" colSpan={2}>Total Allocated Spend</td>
              <td className="pt-2 px-2 text-right">{val.allocatedPercent.toFixed(1)}%</td>
              <td className="pt-2 pl-2 text-right font-bold">{formatInr(val.allocatedTotalInr)}</td>
            </tr>
            <tr>
              <td className="py-1 font-bold" colSpan={2}>Remaining Budget &amp; Reserve</td>
              <td className="py-1 px-2 text-right">{val.reservePercent.toFixed(1)}%</td>
              <td className="py-1 pl-2 text-right font-bold">{formatInr(val.remainingReserveInr)}</td>
            </tr>
            <tr>
              <td className="py-1 font-bold" colSpan={2}>Total User Budget</td>
              <td className="py-1 px-2 text-right">100.0%</td>
              <td className="py-1 pl-2 text-right font-bold">{formatInr(val.totalBudgetInr)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="print-break-avoid space-y-2">
        <h2 className="text-base font-bold text-slate-950 border-b border-slate-300 pb-1">
          4. Preparation Checklist
        </h2>
        <ul className="space-y-1.5 text-xs">
          {workhorse.checklist.map((item) => (
            <li key={item.id} className="flex items-start gap-2">
              <span className="font-mono">{checkedIds[item.id] ? '[x]' : '[ ]'}</span>
              <span>
                <span className="font-semibold">{item.task}</span> ({item.deadlineLabel} · {item.priority} · {item.owner})
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="print-break-avoid space-y-2">
        <h2 className="text-base font-bold text-slate-950 border-b border-slate-300 pb-1">
          5. Risks &amp; Quality Audit Summary
        </h2>
        <p className="text-xs text-slate-800">{finalAuditorOutput.summary}</p>
        {plan.unresolvedIssues.length > 0 && (
          <div className="border border-slate-900 p-2 text-xs">
            <div className="font-bold">Unresolved Critical Issues:</div>
            <ul className="list-disc pl-4 mt-1 space-y-0.5">
              {plan.unresolvedIssues.map((issue) => (
                <li key={issue.id}>
                  [{issue.area}] {issue.description} — Correction: {issue.correctionInstruction}
                </li>
              ))}
            </ul>
          </div>
        )}
        <ul className="list-disc pl-4 text-xs space-y-1">
          {workhorse.risks.map((r) => (
            <li key={r.id}>
              <span className="font-semibold">{r.risk}</span> ({r.severity} severity): {r.mitigation}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
