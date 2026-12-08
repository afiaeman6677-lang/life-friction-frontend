"use client";

import { useState } from "react";
import { Check, Minus, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Card, ErrorCard, Loading, PageTitle } from "@/components/ui";
import { HabitIcon } from "@/components/HabitIcon";
import { ApiError, addHabit, checkHabit, removeHabit } from "@/lib/api";
import { MSG } from "@/lib/messages";
import { invalidate, setQueryData, useQuery } from "@/lib/query";
import type { Habit, HabitKind, HabitStatus, HabitsData } from "@/types";

type Run = (key: string, fn: () => Promise<HabitsData>) => Promise<void>;

/** Pick-list of the approved habits not tracked yet (the backend doesn't accept free-text habits). */
function AddHabitPicker({ kind, run, onClose }: { kind: HabitKind; run: Run; onClose: () => void }) {
  const { data, error, reload } = useQuery("catalogue");
  const options = (data ?? []).filter((h) => h.kind === kind && !h.tracked);
  return (
    <div className="space-y-2 rounded-2xl border-2 border-dashed border-brand-200 bg-white p-4">
      <p className="text-sm font-semibold text-navy-900">Choose a habit to track</p>
      {error && !data ? (
        <p className="text-sm text-muted">
          {error.message}{" "}
          <button type="button" onClick={reload} className="font-semibold text-brand-600 underline">
            Retry
          </button>
        </p>
      ) : !data ? (
        <p className="py-3 text-center text-sm text-muted">Loading habits…</p>
      ) : options.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">You&apos;re already tracking every habit in this list.</p>
      ) : (
        <ul className="max-h-72 space-y-1.5 overflow-y-auto">
          {options.map((h) => (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void run(`add:${h.id}`, () => addHabit(h.id));
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-brand-100 px-3 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${kind === "positive" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
                  <HabitIcon name={h.icon} className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-navy-900">{h.name}</span>
                  <span className="block text-xs text-muted">{h.description}</span>
                </span>
                <Plus className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-slate-100">
          Cancel
        </button>
      </div>
    </div>
  );
}

function HabitRow({
  habit,
  busy,
  removing,
  onCheck,
  onRemove,
}: {
  habit: Habit;
  busy: boolean;
  removing: boolean;
  onCheck: (status: HabitStatus | null) => void;
  onRemove: () => void;
}) {
  const pos = habit.kind === "positive";
  const win: HabitStatus = pos ? "done" : "resisted";
  const checked = habit.todayStatus === win;
  const fell = habit.todayStatus === "fell";
  return (
    <div className={`flex items-center gap-3 rounded-2xl border-2 bg-white p-3 ${pos ? "border-green-200" : "border-red-200"} ${busy ? "opacity-70" : ""}`}>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${pos ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
        <HabitIcon name={habit.icon} className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-navy-900">{habit.name}</p>
        <p className="text-sm text-muted">{habit.description}</p>
        {habit.statement && <p className="mt-0.5 text-xs text-muted">{habit.statement}</p>}
      </div>
      {removing ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          aria-label={`Remove ${habit.name}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Remove
        </button>
      ) : (
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onCheck(checked ? null : win)}
            disabled={busy}
            aria-pressed={checked}
            aria-label={`${pos ? "Done" : "Resisted"} today: ${habit.name}`}
            title={pos ? "Did it today" : "Resisted today"}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 transition disabled:cursor-wait ${
              checked ? "border-green-600 bg-green-600 text-white" : "border-green-300 text-transparent hover:text-green-300"
            }`}
          >
            <Check className="h-6 w-6" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onCheck(fell ? null : "fell")}
            disabled={busy}
            aria-pressed={fell}
            aria-label={`${pos ? "Missed" : "Slipped on"} today: ${habit.name}`}
            title={pos ? "Missed it today" : "Slipped today"}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 transition disabled:cursor-wait ${
              fell ? "border-red-600 bg-red-600 text-white" : "border-red-200 text-transparent hover:text-red-300"
            }`}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function Column({ kind, habits, max, busy, run }: { kind: HabitKind; habits: Habit[]; max: number; busy: Set<string>; run: Run }) {
  const [mode, setMode] = useState<"idle" | "adding" | "removing">("idle");
  const pos = kind === "positive";
  const full = habits.length >= max;
  const removing = mode === "removing" && habits.length > 0;
  const barBtn = `flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-40 ${
    pos ? "bg-teal-950 hover:bg-teal-900" : "bg-red-950 hover:bg-red-900"
  }`;

  return (
    <section className="space-y-3">
      <div className={`flex items-center justify-between gap-2 rounded-full py-1.5 pl-6 pr-1.5 text-white ${pos ? "bg-teal-800" : "bg-red-700"}`}>
        <h2 className="text-lg font-semibold">{pos ? "Positive" : "Negative"} Impact Habits</h2>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setMode((m) => (m === "adding" ? "idle" : "adding"))}
            disabled={full}
            aria-label={mode === "adding" ? "Cancel adding" : `Add ${kind} habit`}
            title={full ? `Maximum ${max} habits` : "Add habit"}
            className={barBtn}
          >
            {mode === "adding" ? <X className="h-5 w-5" aria-hidden /> : <Plus className="h-5 w-5" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => setMode((m) => (m === "removing" ? "idle" : "removing"))}
            disabled={habits.length === 0}
            aria-pressed={removing}
            aria-label={removing ? "Done removing" : `Remove ${kind} habits`}
            title={removing ? "Done" : "Remove habits"}
            className={removing ? "flex h-9 w-9 items-center justify-center rounded-full bg-white text-navy-900" : barBtn}
          >
            {removing ? <Check className="h-5 w-5" aria-hidden /> : <Minus className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>
      {mode === "adding" && <AddHabitPicker kind={kind} run={run} onClose={() => setMode("idle")} />}
      {removing && <p className="text-center text-xs text-muted">Tap Remove on the habits you no longer want to track, then ✓ when done.</p>}
      {habits.map((h) => (
        <HabitRow
          key={h.id}
          habit={h}
          busy={busy.has(h.id)}
          removing={removing}
          onCheck={(status) => void run(h.id, () => checkHabit(h.id, status))}
          onRemove={() => void run(h.id, () => removeHabit(h.id))}
        />
      ))}
      {habits.length === 0 && <p className="rounded-2xl border border-dashed border-brand-200 p-6 text-center text-sm text-muted">No habits yet. Tap + in the bar above to add one.</p>}
      <p className="text-right text-xs text-muted">
        {habits.length}/{max} habits
      </p>
    </section>
  );
}

export default function HabitsPage() {
  const { data, error, reload } = useQuery("habits");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState("");

  /** Runs one habit mutation, shows its row as busy, and swaps in the habits list the API returns. */
  const run: Run = async (key, fn) => {
    const id = key.startsWith("add:") ? "" : key;
    setActionError("");
    if (id) setBusy((s) => new Set(s).add(id));
    try {
      setQueryData("habits", await fn());
      // Scores and the catalogue's "tracked" flags depend on what's being tracked / ticked.
      invalidate("catalogue", "dashboard", "forecast");
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : MSG.server);
    } finally {
      if (id)
        setBusy((s) => {
          const next = new Set(s);
          next.delete(id);
          return next;
        });
    }
  };

  if (error && !data) return <ErrorCard message={error.message} onRetry={reload} />;
  if (!data) return <Loading label="Loading your habits…" />;

  return (
    <div className="animate-fade-up">
      <PageTitle title="Habits" subtitle="Behavior Impact Engine — tick what you did (or resisted) today" />
      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm text-red-700">
          {actionError}
        </p>
      )}
      <div className="grid gap-8 lg:grid-cols-2">
        <Column kind="positive" habits={data.positive} max={data.maxPerKind} busy={busy} run={run} />
        <Column kind="negative" habits={data.negative} max={data.maxPerKind} busy={busy} run={run} />
      </div>
      <Card className="mt-6 flex flex-col gap-4 bg-brand-100/80 sm:flex-row sm:items-center">
        <Sparkles className="h-6 w-6 shrink-0 text-brand-600" aria-hidden />
        <p className="flex-1 text-navy-900">
          <span className="font-semibold">AI Insight:</span>{" "}
          {data.aiInsight || "Track a few habits for a week and we'll show which ones move your productivity the most."}
        </p>
        <div className="rounded-xl bg-white px-4 py-2 text-center">
          <p className="text-xs text-muted">Resistency Score</p>
          <p className="text-2xl font-bold text-navy-900">{data.resistency === null ? "—" : `${data.resistency}%`}</p>
        </div>
      </Card>
    </div>
  );
}
