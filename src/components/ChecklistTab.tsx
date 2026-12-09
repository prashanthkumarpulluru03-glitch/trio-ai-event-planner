import React, { useMemo, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import type { EventPlanResult, TaskPriority } from '../shared/types.ts';

interface ChecklistTabProps {
  plan: EventPlanResult;
  checkedIds: Record<string, boolean>;
  onToggleItem: (id: string) => void;
  onResetAll: () => void;
}

const PRIORITY_STYLE: Record<TaskPriority, { label: string; color: string }> = {
  high: { label: 'High priority', color: 'text-rose-300' },
  medium: { label: 'Medium priority', color: 'text-amber-300' },
  low: { label: 'Low priority', color: 'text-slate-400' },
};

export function ChecklistTab({
  plan,
  checkedIds,
  onToggleItem,
  onResetAll,
}: ChecklistTabProps) {
  const [filter, setFilter] = useState<'all' | 'remaining' | TaskPriority>('all');
  const items = plan.workhorse.checklist;

  const sortedItems = useMemo(() => {
    return [...items].sort((a, b) => b.deadlineDaysBefore - a.deadlineDaysBefore);
  }, [items]);

  const filtered = useMemo(() => {
    if (filter === 'all') return sortedItems;
    if (filter === 'remaining') return sortedItems.filter((item) => !checkedIds[item.id]);
    return sortedItems.filter((item) => item.priority === filter);
  }, [sortedItems, filter, checkedIds]);

  const completedCount = items.filter((i) => checkedIds[i.id]).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Progress & Filter Header */}
      <div className="space-y-3 pb-4 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-100 font-mono tabular-nums">
              {completedCount} of {items.length} preparation tasks completed ({pct}%)
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {plan.isSample
                ? 'Sample checklist progress is stored separately in your browser.'
                : 'Checklist progress is saved automatically to this device.'}
            </p>
          </div>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={onResetAll}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-700 bg-[#121D36] hover:bg-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset progress</span>
            </button>
          )}
        </div>

        <div className="w-full h-2 bg-[#080F20] rounded-full overflow-hidden border border-slate-800">
          <div
            className="h-full bg-cyan-500 transition-all duration-300 rounded-full"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          {(
            [
              { id: 'all', label: `All (${items.length})` },
              { id: 'remaining', label: `Remaining (${items.length - completedCount})` },
              { id: 'high', label: 'High' },
              { id: 'medium', label: 'Medium' },
              { id: 'low', label: 'Low' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === btn.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#121D36] text-slate-300 hover:text-slate-100'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Touch-Friendly Interactive Checklist Rows */}
      <div className="divide-y divide-slate-800/80">
        {filtered.map((item) => {
          const isChecked = Boolean(checkedIds[item.id]);
          const prio = PRIORITY_STYLE[item.priority] || PRIORITY_STYLE.medium;
          return (
            <label
              key={item.id}
              className="flex items-start gap-3.5 py-3.5 min-h-[56px] cursor-pointer hover:bg-slate-800/20 -mx-2 px-2 rounded-xl transition-colors"
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => onToggleItem(item.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                  isChecked
                    ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                    : 'bg-[#080F20] border-slate-600 text-transparent'
                }`}
              >
                <Check className="w-4 h-4 stroke-[2.75]" />
              </span>

              <div className="flex-1 min-w-0">
                <div
                  className={`text-sm font-medium leading-snug transition-colors ${
                    isChecked ? 'line-through text-slate-500' : 'text-slate-100'
                  }`}
                >
                  {item.task}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                  <span className="font-mono tabular-nums text-cyan-300">{item.deadlineLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Owner: {item.owner}</span>
                  <span aria-hidden="true">·</span>
                  <span className={prio.color}>{prio.label}</span>
                </div>
              </div>
            </label>
          );
        })}

        {filtered.length === 0 && (
          <div className="py-10 text-center text-sm text-slate-400">
            No tasks match this filter.
          </div>
        )}
      </div>
    </div>
  );
}
