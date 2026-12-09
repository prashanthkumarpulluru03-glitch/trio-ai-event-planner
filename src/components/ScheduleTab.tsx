import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import type { EventPlanResult, ScheduleCategory } from '../shared/types.ts';
import { formatMinutesAsDuration, parseTimeToMinutes } from '../shared/validator.ts';

interface ScheduleTabProps {
  plan: EventPlanResult;
}

const CATEGORY_LABELS: Record<ScheduleCategory, string> = {
  setup: 'Setup',
  program: 'Program',
  break: 'Break',
  logistics: 'Logistics',
  cleanup: 'Cleanup',
};

const CATEGORY_TEXT_COLORS: Record<ScheduleCategory, string> = {
  setup: 'text-cyan-300',
  program: 'text-violet-300',
  break: 'text-emerald-300',
  logistics: 'text-amber-300',
  cleanup: 'text-slate-300',
};

const CATEGORY_BAR_COLORS: Record<ScheduleCategory, string> = {
  setup: 'bg-cyan-500',
  program: 'bg-violet-500',
  break: 'bg-emerald-500',
  logistics: 'bg-amber-500',
  cleanup: 'bg-slate-500',
};

export function ScheduleTab({ plan }: ScheduleTabProps) {
  const [filter, setFilter] = useState<'all' | ScheduleCategory>('all');
  const { schedule } = plan.workhorse;
  const { programmaticValidation: val } = plan;

  const overlapIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ov of val.overlaps) {
      ids.add(ov.firstItemId);
      ids.add(ov.secondItemId);
    }
    return ids;
  }, [val.overlaps]);

  const timelineVisual = useMemo(() => {
    const parsed = schedule
      .map((item) => {
        const s = parseTimeToMinutes(item.startTime);
        const e = parseTimeToMinutes(item.endTime);
        if (s === null || e === null || e <= s) return null;
        return { item, start: s, end: e, duration: e - s };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (parsed.length === 0) return null;
    const minStart = Math.min(...parsed.map((p) => p.start));
    const maxEnd = Math.max(...parsed.map((p) => p.end));
    const span = Math.max(1, maxEnd - minStart);

    return {
      minStartLabel: parsed[0].item.startTime,
      maxEndLabel: parsed[parsed.length - 1].item.endTime,
      blocks: parsed.map((p) => ({
        ...p,
        leftPct: ((p.start - minStart) / span) * 100,
        widthPct: Math.max(2, (p.duration / span) * 100),
      })),
    };
  }, [schedule]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return schedule;
    return schedule.filter((item) => item.category === filter);
  }, [schedule, filter]);

  return (
    <div className="space-y-6">
      {/* Programmatic Schedule Verification Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <span className="flex items-center gap-1.5 text-slate-300 font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 text-cyan-400" />
            <span>Total span: {formatMinutesAsDuration(val.scheduleDurationMinutes)}</span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span
            className={`flex items-center gap-1.5 font-medium ${
              val.overlaps.length === 0 ? 'text-emerald-300' : 'text-rose-400'
            }`}
          >
            {val.overlaps.length === 0 ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>
              {val.overlaps.length === 0
                ? '0 overlaps detected'
                : `${val.overlaps.length} overlap(s) detected`}
            </span>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-400">
            Setup: {val.hasSetupBlock ? 'Included' : 'Missing'} / Break: {val.hasBreakBlock ? 'Included' : 'Missing'} / Cleanup: {val.hasCleanupBlock ? 'Included' : 'Missing'}
          </span>
        </div>

        {/* Category Filter Controls */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
          {(['all', 'setup', 'program', 'break', 'logistics', 'cleanup'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#121D36] text-slate-300 hover:text-slate-100'
              }`}
            >
              {cat === 'all' ? `All (${schedule.length})` : CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Visual Proportional Day Timeline Strip */}
      {timelineVisual && (
        <div className="space-y-2 pb-4 border-b border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
            <span>{timelineVisual.minStartLabel} Start</span>
            <span>Proportional Day Timeline</span>
            <span>{timelineVisual.maxEndLabel} End</span>
          </div>
          <div className="relative h-6 w-full rounded-lg bg-[#060B18] border border-slate-800 overflow-hidden">
            {timelineVisual.blocks.map((b) => {
              const isOverlap = overlapIds.has(b.item.id);
              const colorClass = isOverlap
                ? 'bg-rose-500/85'
                : CATEGORY_BAR_COLORS[b.item.category] || 'bg-violet-500';
              return (
                <div
                  key={b.item.id}
                  title={`${b.item.startTime}–${b.item.endTime} · ${b.item.title} (${formatMinutesAsDuration(b.duration)})`}
                  style={{ left: `${b.leftPct}%`, width: `${b.widthPct}%` }}
                  className={`absolute top-0 bottom-0 ${colorClass} border-r border-[#060B18]/80 opacity-90 hover:opacity-100 transition-opacity`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
            {(['setup', 'program', 'break', 'logistics', 'cleanup'] as const).map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-xs ${CATEGORY_BAR_COLORS[cat]}`} />
                <span>{CATEGORY_LABELS[cat]}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Overlap Warning Callout */}
      {val.overlaps.length > 0 && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-200 space-y-1.5"
        >
          <div className="font-semibold text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Programmatic Overlap Alert</span>
          </div>
          {val.overlaps.map((ov, idx) => (
            <p key={idx} className="font-mono tabular-nums">
              {ov.firstTitle} ({ov.firstRange}) overlaps {ov.secondTitle} ({ov.secondRange}) by {ov.overlapMinutes} min.
            </p>
          ))}
        </div>
      )}

      {/* Chronological Agenda List */}
      <div className="divide-y divide-slate-800/80">
        {filteredItems.map((item) => {
          const startMin = parseTimeToMinutes(item.startTime);
          const endMin = parseTimeToMinutes(item.endTime);
          const duration = startMin !== null && endMin !== null && endMin > startMin ? endMin - startMin : null;
          const hasOverlap = overlapIds.has(item.id);

          return (
            <div
              key={item.id}
              className={`py-4 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-6 ${
                hasOverlap ? 'bg-rose-500/5 -mx-3 px-3 rounded-xl' : ''
              }`}
            >
              {/* Left Time Column */}
              <div className="sm:w-36 shrink-0 flex sm:flex-col items-baseline sm:items-start justify-between gap-2">
                <div className="font-mono tabular-nums text-sm font-semibold text-slate-100">
                  {item.startTime} – {item.endTime}
                </div>
                <div className="font-mono tabular-nums text-xs text-slate-400">
                  {duration !== null ? formatMinutesAsDuration(duration) : 'Invalid time'}
                </div>
              </div>

              {/* Right Activity Content */}
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h3 className="text-sm sm:text-base font-semibold text-slate-100">{item.title}</h3>
                  {hasOverlap && (
                    <span className="text-xs font-medium text-rose-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Overlap</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span className={`font-medium ${CATEGORY_TEXT_COLORS[item.category] || 'text-slate-300'}`}>
                    {CATEGORY_LABELS[item.category] || item.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Owner: {item.owner}</span>
                </div>

                <p className="text-sm text-slate-300 leading-relaxed pt-0.5">{item.description}</p>
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="py-10 text-center text-sm text-slate-400">
            No schedule blocks match the selected category.
          </div>
        )}
      </div>
    </div>
  );
}
