import React, { useMemo, useState } from 'react';
import { Calendar, IndianRupee, Loader2, Play, RotateCcw, Users } from 'lucide-react';
import type { EventInput } from '../shared/types.ts';
import { formatInr, validateEventInput } from '../shared/validator.ts';

interface EventInputFormProps {
  isGenerating: boolean;
  onGenerate: (input: EventInput) => void;
  onLoadSample: () => void;
  onCancel?: () => void;
}

const EVENT_PRESETS = [
  { label: 'College Fest', type: 'College Tech & Cultural Fest', budget: 200000, guests: 300 },
  { label: 'Workshop', type: 'Hands-on AI & Design Workshop', budget: 35000, guests: 60 },
  { label: 'Birthday', type: 'Milestone Birthday Dinner & Party', budget: 75000, guests: 80 },
  { label: 'Community Meetup', type: 'Startup & Developer Community Meetup', budget: 45000, guests: 100 },
];

function getDefaultDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  return date.toISOString().slice(0, 10);
}

export function EventInputForm({
  isGenerating,
  onGenerate,
  onLoadSample,
  onCancel,
}: EventInputFormProps) {
  const [eventType, setEventType] = useState('College Tech Workshop');
  const [eventDate, setEventDate] = useState(getDefaultDate);
  const [budgetStr, setBudgetStr] = useState('60000');
  const [guestsStr, setGuestsStr] = useState('120');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [touchedErrors, setTouchedErrors] = useState<string[]>([]);

  const numericBudget = Number(budgetStr);
  const numericGuests = Number(guestsStr);

  const perGuestPreview = useMemo(() => {
    if (!Number.isFinite(numericBudget) || !Number.isFinite(numericGuests) || numericGuests <= 0 || numericBudget <= 0) {
      return null;
    }
    return Math.round(numericBudget / numericGuests);
  }, [numericBudget, numericGuests]);

  const applyPreset = (preset: (typeof EVENT_PRESETS)[number]) => {
    setEventType(preset.type);
    setBudgetStr(String(preset.budget));
    setGuestsStr(String(preset.guests));
    setTouchedErrors([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: EventInput = {
      eventType: eventType.trim(),
      eventDate: eventDate.trim(),
      totalBudgetInr: Math.round(Number(budgetStr)),
      guestCount: Math.round(Number(guestsStr)),
      additionalNotes: additionalNotes.trim(),
    };

    const errors = validateEventInput(payload);
    if (errors.length > 0) {
      setTouchedErrors(errors);
      return;
    }

    setTouchedErrors([]);
    onGenerate(payload);
  };

  return (
    <section
      id="planner-form"
      className="bg-[#0A1022] border border-slate-800/90 rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-50 tracking-tight">Event Brief</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Define constraints for Mastermind, Workhorse, and Devil&apos;s Advocate
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSample}
            disabled={isGenerating}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load Sample Event
          </button>
        </div>

        {/* Interactive quick preset selector buttons */}
        <div className="mb-5">
          <div className="text-xs text-slate-400 mb-2">Quick templates</div>
          <div className="flex flex-wrap gap-2">
            {EVENT_PRESETS.map((preset) => {
              const active = eventType === preset.type;
              return (
                <button
                  key={preset.label}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => applyPreset(preset)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-violet-600/25 text-violet-200 border border-violet-500/50'
                      : 'bg-[#121D36] text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="event-type" className="block text-xs font-medium text-slate-300 mb-1.5">
              Event type
            </label>
            <input
              id="event-type"
              type="text"
              required
              disabled={isGenerating}
              value={eventType}
              onChange={(e) => {
                setEventType(e.target.value);
                if (touchedErrors.length) setTouchedErrors([]);
              }}
              placeholder="e.g., College Fest, UI/UX Workshop, 25th Birthday"
              className="w-full min-h-[44px] rounded-xl bg-[#080F20] border border-slate-700/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-date" className="block text-xs font-medium text-slate-300 mb-1.5">
                Event date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="event-date"
                  type="date"
                  required
                  disabled={isGenerating}
                  value={eventDate}
                  onChange={(e) => {
                    setEventDate(e.target.value);
                    if (touchedErrors.length) setTouchedErrors([]);
                  }}
                  className="w-full min-h-[44px] rounded-xl bg-[#080F20] border border-slate-700/80 pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label htmlFor="guest-count" className="block text-xs font-medium text-slate-300 mb-1.5">
                Number of guests
              </label>
              <div className="relative">
                <Users className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="guest-count"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={50000}
                  step={1}
                  required
                  disabled={isGenerating}
                  value={guestsStr}
                  onChange={(e) => {
                    setGuestsStr(e.target.value);
                    if (touchedErrors.length) setTouchedErrors([]);
                  }}
                  placeholder="120"
                  className="w-full min-h-[44px] rounded-xl bg-[#080F20] border border-slate-700/80 pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="total-budget" className="block text-xs font-medium text-slate-300">
                Total budget (INR)
              </label>
              {perGuestPreview !== null && (
                <span className="text-xs font-mono tabular-nums text-cyan-400">
                  {formatInr(perGuestPreview)} / guest
                </span>
              )}
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="total-budget"
                type="number"
                inputMode="numeric"
                min={1000}
                max={100000000}
                step={500}
                required
                disabled={isGenerating}
                value={budgetStr}
                onChange={(e) => {
                  setBudgetStr(e.target.value);
                  if (touchedErrors.length) setTouchedErrors([]);
                }}
                placeholder="60000"
                className="w-full min-h-[44px] rounded-xl bg-[#080F20] border border-slate-700/80 pl-10 pr-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors disabled:opacity-60"
              />
            </div>
            {Number.isFinite(numericBudget) && numericBudget >= 1000 && (
              <div className="text-xs text-slate-400 mt-1.5 font-mono tabular-nums">
                Ceiling: {formatInr(numericBudget)} · Target reserve: ~{formatInr(Math.round(numericBudget * 0.08))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="event-notes" className="block text-xs font-medium text-slate-300 mb-1.5">
              Venue or special constraints (optional)
            </label>
            <textarea
              id="event-notes"
              rows={2}
              maxLength={600}
              disabled={isGenerating}
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="e.g., Campus seminar hall, vegetarian snacks, need projector and Wi-Fi"
              className="w-full rounded-xl bg-[#080F20] border border-slate-700/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/25 transition-colors resize-none disabled:opacity-60"
            />
          </div>

          {touchedErrors.length > 0 && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200 space-y-1"
            >
              {touchedErrors.map((err, idx) => (
                <p key={idx}>{err}</p>
              ))}
            </div>
          )}

          <div className="pt-1 flex items-center gap-3">
            <button
              type="submit"
              disabled={isGenerating}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-[0.99] disabled:bg-violet-600/50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Agents Collaborating...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Generate Event Plan</span>
                </>
              )}
            </button>

            {isGenerating && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-700 bg-[#121D36] hover:bg-slate-800 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
