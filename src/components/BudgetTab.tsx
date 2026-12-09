import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { EventPlanResult } from '../shared/types.ts';
import { formatInr } from '../shared/validator.ts';

interface BudgetTabProps {
  plan: EventPlanResult;
}

const SLICE_PALETTE = [
  { hex: '#8B5CF6', bg: 'bg-violet-500' },
  { hex: '#06B6D4', bg: 'bg-cyan-500' },
  { hex: '#6366F1', bg: 'bg-indigo-500' },
  { hex: '#14B8A6', bg: 'bg-teal-500' },
  { hex: '#38BDF8', bg: 'bg-sky-400' },
  { hex: '#A855F7', bg: 'bg-purple-500' },
  { hex: '#3B82F6', bg: 'bg-blue-500' },
];

const PRIORITY_TEXT: Record<string, { label: string; className: string }> = {
  essential: { label: 'Essential', className: 'text-cyan-300' },
  recommended: { label: 'Recommended', className: 'text-violet-300' },
  optional: { label: 'Optional', className: 'text-slate-400' },
};

export function BudgetTab({ plan }: BudgetTabProps) {
  const { programmaticValidation: val, workhorse } = plan;
  const isOverBudget = val.remainingReserveInr < 0;
  const [activeId, setActiveId] = useState<string | null>(null);

  const donutSegments = useMemo(() => {
    const denominator = Math.max(val.totalBudgetInr, val.allocatedTotalInr, 1);
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    const slices = val.computedBudgetRows.map((row, idx) => {
      const fraction = Math.max(0, row.amountInr) / denominator;
      const length = fraction * circumference;
      const startOffset = cumulative;
      cumulative += length;
      return {
        id: row.id,
        label: row.category,
        amountInr: row.amountInr,
        percent: row.computedPercentOfTotal,
        color: SLICE_PALETTE[idx % SLICE_PALETTE.length].hex,
        bgClass: SLICE_PALETTE[idx % SLICE_PALETTE.length].bg,
        dashArray: `${Math.max(0, length - 2)} ${circumference}`,
        dashOffset: -startOffset,
      };
    });

    if (!isOverBudget && val.remainingReserveInr > 0) {
      const fraction = val.remainingReserveInr / denominator;
      const length = fraction * circumference;
      slices.push({
        id: 'reserve',
        label: 'Unallocated Reserve',
        amountInr: val.remainingReserveInr,
        percent: val.reservePercent,
        color: '#10B981',
        bgClass: 'bg-emerald-500',
        dashArray: `${Math.max(0, length - 2)} ${circumference}`,
        dashOffset: -cumulative,
      });
    }

    return { slices, radius, circumference };
  }, [val, isOverBudget]);

  const activeSlice = donutSegments.slices.find((s) => s.id === activeId) ?? null;

  return (
    <div className="space-y-7">
      {/* Deterministic JS Calculation Notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex items-center gap-2 text-xs">
          {isOverBudget ? (
            <>
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="text-rose-300 font-medium">
                Independent JS check: Allocated spend breaches INR ceiling by{' '}
                <span className="font-mono tabular-nums">{formatInr(Math.abs(val.remainingReserveInr))}</span>
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-slate-300">
                Totals, percentages &amp; reserve independently calculated in JavaScript · Per-guest:{' '}
                <span className="font-mono tabular-nums text-cyan-300">{formatInr(val.perGuestAllocatedInr)}</span>
              </span>
            </>
          )}
        </div>
        <span className="text-xs text-slate-400">{workhorse.overview.perGuestEstimateNote}</span>
      </div>

      {/* Interactive Analytics Row: SVG Donut Chart + Category Allocation Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pb-6 border-b border-slate-800/80">
        {/* Donut Chart */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-48 h-48 flex items-center justify-center">
            <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" role="img" aria-label="Budget distribution donut chart">
              <circle cx="80" cy="80" r={donutSegments.radius} fill="none" stroke="#16213D" strokeWidth="18" />
              {donutSegments.slices.map((slice) => {
                const isSelected = activeId === slice.id;
                return (
                  <circle
                    key={slice.id}
                    cx="80"
                    cy="80"
                    r={donutSegments.radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isSelected ? 22 : 18}
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    onMouseEnter={() => setActiveId(slice.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                    className="transition-all duration-200 cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[11px] text-slate-400 truncate max-w-[120px]">
                {activeSlice ? activeSlice.label : 'Allocated Total'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-slate-50 mt-0.5">
                {formatInr(activeSlice ? activeSlice.amountInr : val.allocatedTotalInr)}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-cyan-300">
                {activeSlice ? `${activeSlice.percent.toFixed(1)}%` : `${val.allocatedPercent.toFixed(1)}%`}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">Hover or tap any segment to inspect share</p>
        </div>

        {/* Category Horizontal Bar Breakdown */}
        <div className="lg:col-span-7 space-y-3">
          {donutSegments.slices.map((slice) => {
            const isSelected = activeId === slice.id;
            const barWidth = Math.min(100, Math.max(2, slice.percent));
            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => setActiveId((prev) => (prev === slice.id ? null : slice.id))}
                className={`w-full text-left space-y-1.5 rounded-lg p-1.5 -mx-1.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-slate-800/50' : 'hover:bg-slate-800/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${slice.bgClass}`} />
                    <span className="text-slate-200 font-medium truncate">{slice.label}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-300 shrink-0">
                    {formatInr(slice.amountInr)} · {slice.percent.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#060B18] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${slice.bgClass}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Itemized INR Ledger Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-xs text-slate-400">
              <th className="py-3 pr-4 font-medium">Category &amp; Rationale</th>
              <th className="py-3 px-3 font-medium hidden sm:table-cell">Priority</th>
              <th className="py-3 px-3 font-medium text-right">Share</th>
              <th className="py-3 pl-3 font-medium text-right">Amount (INR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-sm">
            {val.computedBudgetRows.map((row, idx) => {
              const prio = PRIORITY_TEXT[row.priority] || PRIORITY_TEXT.recommended;
              const palette = SLICE_PALETTE[idx % SLICE_PALETTE.length];
              return (
                <tr
                  key={row.id}
                  onMouseEnter={() => setActiveId(row.id)}
                  onMouseLeave={() => setActiveId(null)}
                  className={`transition-colors ${activeId === row.id ? 'bg-slate-800/40' : 'hover:bg-slate-800/20'}`}
                >
                  <td className="py-3.5 pr-4 align-top">
                    <div className="flex items-start gap-2.5">
                      <span className={`w-2 h-2 rounded-xs mt-1.5 shrink-0 ${palette.bg}`} />
                      <div>
                        <div className="font-medium text-slate-100">{row.category}</div>
                        <div className="text-xs text-slate-400 mt-0.5 leading-relaxed">{row.rationale}</div>
                        <div className={`text-xs mt-1 sm:hidden ${prio.className}`}>{prio.label}</div>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3.5 px-3 align-top text-xs font-medium hidden sm:table-cell whitespace-nowrap ${prio.className}`}>
                    {prio.label}
                  </td>
                  <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums text-xs text-slate-300 whitespace-nowrap">
                    {row.computedPercentOfTotal.toFixed(1)}%
                  </td>
                  <td className="py-3.5 pl-3 align-top text-right font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                    {formatInr(row.amountInr)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-slate-700/90 text-sm">
            <tr>
              <td className="pt-4 pb-2 pr-4 font-medium text-slate-300" colSpan={2}>
                Total Allocated Spend
              </td>
              <td className="pt-4 pb-2 px-3 text-right font-mono tabular-nums text-xs text-slate-300">
                {val.allocatedPercent.toFixed(1)}%
              </td>
              <td
                className={`pt-4 pb-2 pl-3 text-right font-mono tabular-nums font-bold ${
                  isOverBudget ? 'text-rose-400' : 'text-slate-100'
                }`}
              >
                {formatInr(val.allocatedTotalInr)}
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-4 font-medium text-slate-300" colSpan={2}>
                {isOverBudget ? 'Budget Deficit (Over Limit)' : 'Remaining Budget & Contingency Reserve'}
              </td>
              <td
                className={`py-2 px-3 text-right font-mono tabular-nums text-xs ${
                  isOverBudget ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {val.reservePercent.toFixed(1)}%
              </td>
              <td
                className={`py-2 pl-3 text-right font-mono tabular-nums font-bold ${
                  isOverBudget ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {formatInr(val.remainingReserveInr)}
              </td>
            </tr>
            <tr className="border-t border-slate-800/80">
              <td className="pt-3 pb-1 pr-4 font-semibold text-slate-100" colSpan={2}>
                Total User Budget Ceiling
              </td>
              <td className="pt-3 pb-1 px-3 text-right font-mono tabular-nums text-xs text-slate-400">
                100.0%
              </td>
              <td className="pt-3 pb-1 pl-3 text-right font-mono tabular-nums font-bold text-cyan-300">
                {formatInr(val.totalBudgetInr)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
