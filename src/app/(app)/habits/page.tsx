"use client";

import { useState, type FormEvent } from "react";
import { Check, Minus, Plus, Sparkles, Trash2, TrendingDown, TrendingUp, X } from "lucide-react";
import { Card, ErrorCard, Loading, PageTitle } from "@/components/ui";
import { HabitIcon } from "@/components/HabitIcon";
import { ScoreBar } from "@/components/LevelCard";
import { ApiError, addCustomHabit, addHabit, checkHabit, removeHabit } from "@/lib/api";
import { MSG } from "@/lib/messages";
import { invalidate, setQueryData, useQuery } from "@/lib/query";
import type { Habit, HabitKind, HabitStatus, HabitsData } from "@/types";

type Run = (key: string, fn: () => Promise<HabitsData>) => Promise<void>;

/** The backend's text while it has too little data for a habit (app/core/messages.py HABIT_LEARNING). */
const LEARNING = "We're still learning how this habit affects you.";

/**
 * Same colors as before (teal = positive, red = negative), applied as accents on white cards.
 * Class names are written out in full so Tailwind generates them.
 */
const TONE = {
  positive: {
    accent: "bg-teal-700",
    tile: "bg-teal-50 text-teal-700",
    title: "Positive Impact Habits",
    hint: "Tick what you did today",
    win: { status: "done" as HabitStatus, label: "Done", title: "Did it today" },
    lose: { label: "Missed", title: "Missed it today" },
    bar: "#0f766e", // teal-700
    rowDone: "bg-teal-50/50",
    icon: TrendingUp,
  },
  negative: {
    accent: "bg-red-700",
    tile: "bg-red-50 text-red-700",
    title: "Negative Impact Habits",
    hint: "Tick what you resisted today",
    win: { status: "resisted" as HabitStatus, label: "Resisted", title: "Resisted it today" },
    lose: { label: "Slipped", title: "Slipped today" },
    bar: "#b91c1c", // red-700
    rowDone: "bg-red-50/40",
    icon: TrendingDown,
  },
} as const;

/** Pick-list of the approved habits not tracked yet (the backend doesn't accept free-text habits). */
/** Same limit as the backend (AddHabitIn.name). */
const MAX_HABIT_NAME = 60;

function AddHabitPicker({ kind, run, onClose }: { kind: HabitKind; run: Run; onClose: () => void }) {
  const { data, error, reload } = useQuery("catalogue");
  const options = (data ?? []).filter((h) => h.kind === kind && !h.tracked);
  const [name, setName] = useState("");
  const inputId = `own-habit-${kind}`;

  function addOwn(e: FormEvent) {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) return;
    onClose();
    void run(`add:own`, () => addCustomHabit(clean, kind));
  }

  return (
    <div className="border-b border-brand-100 bg-brand-50/40 px-5 py-4">
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={inputId} className="text-sm font-semibold text-navy-900">
          Write your own habit
        </label>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-muted hover:bg-white">
          Cancel
        </button>
      </div>
      <form onSubmit={addOwn} className="flex gap-2">
        <input
          id={inputId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_HABIT_NAME}
          autoComplete="off"
          placeholder={kind === "positive" ? "e.g. Read for 20 minutes" : "e.g. Scrolling social media in bed"}
          className="min-w-0 flex-1 rounded-xl border border-brand-100 bg-white px-3 py-2 text-sm text-navy-900 outline-none placeholder:text-muted/70 focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-navy-800 px-3 py-2 text-sm font-semibold text-white transition hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden /> Add
        </button>
      </form>
      <p className="mb-2 mt-4 text-sm font-semibold text-navy-900">Or pick a suggested habit</p>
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
                className="flex w-full items-center gap-3 rounded-xl border border-brand-100 bg-white px-3 py-2 text-left transition hover:border-brand-300"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${TONE[kind].tile}`}>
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
  const t = TONE[habit.kind];
  const won = habit.todayStatus === t.win.status;
  const fell = habit.todayStatus === "fell";
  // Only show the statement when it says something new: a data-backed finding, not the description or "still learning".
  const learning = !habit.statement || habit.statement === LEARNING;
  const finding = !learning && habit.statement !== habit.description ? habit.statement : "";

  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 transition sm:flex-nowrap ${won ? t.rowDone : ""} ${busy ? "opacity-60" : ""}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.tile}`}>
        <HabitIcon name={habit.icon} className="h-5.5 w-5.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">
          {habit.name}
          {learning && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-muted">Learning</span>}
        </p>
        <p className="text-sm text-muted">{habit.description}</p>
        {finding && <p className="mt-1 text-xs font-medium text-navy-700">{finding}</p>}
      </div>

      {removing ? (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          aria-label={`Remove ${habit.name}`}
          className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden /> Remove
        </button>
      ) : (
        <div className="ml-auto flex shrink-0 rounded-xl border border-brand-100 bg-white p-1" role="group" aria-label={`Today: ${habit.name}`}>
          <button
            type="button"
            onClick={() => onCheck(won ? null : t.win.status)}
            disabled={busy}
            aria-pressed={won}
            title={t.win.title}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:cursor-wait ${
              won ? "bg-green-600 text-white" : "text-navy-700 hover:bg-green-50"
            }`}
          >
            <Check className="h-4 w-4" aria-hidden /> {t.win.label}
          </button>
          <button
            type="button"
            onClick={() => onCheck(fell ? null : "fell")}
            disabled={busy}
            aria-pressed={fell}
            title={t.lose.title}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:cursor-wait ${
              fell ? "bg-red-600 text-white" : "text-navy-700 hover:bg-red-50"
            }`}
          >
            <X className="h-4 w-4" aria-hidden /> {t.lose.label}
          </button>
        </div>
      )}
    </li>
  );
}

function Column({ kind, habits, max, busy, run }: { kind: HabitKind; habits: Habit[]; max: number; busy: Set<string>; run: Run }) {
  const [mode, setMode] = useState<"idle" | "adding" | "removing">("idle");
  const t = TONE[kind];
  const full = habits.length >= max;
  const removing = mode === "removing" && habits.length > 0;
  const wins = habits.filter((h) => h.todayStatus === t.win.status).length;
  const Icon = t.icon;
  const headBtn =
    "flex h-9 w-9 items-center justify-center rounded-lg border border-brand-100 bg-white text-navy-700 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section className="overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-sm shadow-brand-900/5">
      <div className={`h-1.5 ${t.accent}`} aria-hidden />
      <div className="flex items-start justify-between gap-3 border-b border-brand-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${t.tile}`}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-navy-900">{t.title}</h2>
            <p className="text-xs text-muted">
              {t.hint} · {habits.length}/{max} habits
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            onClick={() => setMode((m) => (m === "adding" ? "idle" : "adding"))}
            disabled={full}
            aria-label={mode === "adding" ? "Cancel adding" : `Add ${kind} habit`}
            title={full ? `Maximum ${max} habits` : "Add habit"}
            className={mode === "adding" ? `${headBtn} border-navy-800 bg-navy-800 text-white hover:bg-navy-900` : headBtn}
          >
            {mode === "adding" ? <X className="h-4.5 w-4.5" aria-hidden /> : <Plus className="h-4.5 w-4.5" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => setMode((m) => (m === "removing" ? "idle" : "removing"))}
            disabled={habits.length === 0}
            aria-pressed={removing}
            aria-label={removing ? "Done removing" : `Remove ${kind} habits`}
            title={removing ? "Done" : "Remove habits"}
            className={removing ? `${headBtn} border-navy-800 bg-navy-800 text-white hover:bg-navy-900` : headBtn}
          >
            {removing ? <Check className="h-4.5 w-4.5" aria-hidden /> : <Minus className="h-4.5 w-4.5" aria-hidden />}
          </button>
        </div>
      </div>

      {habits.length > 0 && !removing && (
        <div className="border-b border-brand-100 px-5 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-navy-800">Today</span>
            <span className="text-muted">
              {wins} of {habits.length} {kind === "positive" ? "done" : "resisted"}
            </span>
          </div>
          <ScoreBar value={Math.round((wins / habits.length) * 100)} color={t.bar} label={`${t.title} today`} />
        </div>
      )}

      {mode === "adding" && <AddHabitPicker kind={kind} run={run} onClose={() => setMode("idle")} />}
      {removing && <p className="border-b border-brand-100 bg-red-50/40 px-5 py-2.5 text-xs text-navy-800">Tap Remove on habits you no longer want to track, then ✓ when done.</p>}

      {habits.length > 0 ? (
        <ul className="divide-y divide-brand-100">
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
        </ul>
      ) : (
        mode !== "adding" && (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-muted">No habits yet.</p>
            <button
              type="button"
              onClick={() => setMode("adding")}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-brand-200 px-3 py-2 text-sm font-semibold text-navy-800 hover:bg-brand-50"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add a habit
            </button>
          </div>
        )
      )}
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
      // A server without own-habit support rejects the typed name as a validation error.
      if (key === "add:own" && err instanceof ApiError && err.code === "validation_error")
        setActionError("Writing your own habits needs the latest server update. For now, please pick a suggested habit.");
      else setActionError(err instanceof ApiError ? err.message : MSG.server);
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
      <PageTitle title="Habits" subtitle="Behavior Impact Engine: tick what you did, or resisted, today" />
      {actionError && (
        <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Column kind="positive" habits={data.positive} max={data.maxPerKind} busy={busy} run={run} />
        <Column kind="negative" habits={data.negative} max={data.maxPerKind} busy={busy} run={run} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-semibold text-navy-900">AI Insight</h2>
            <p className="mt-1 text-sm text-navy-800">
              {data.aiInsight || "Track a few habits for a week and we'll show which ones move your productivity the most."}
            </p>
          </div>
        </Card>
        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold text-navy-900">Resistency Score</h2>
            <p className="text-2xl font-bold text-navy-900">{data.resistency === null ? "–" : `${data.resistency}%`}</p>
          </div>
          <div className="mt-3">
            <ScoreBar value={data.resistency ?? 0} color="#2458d8" label="Resistency Score" />
          </div>
          <p className="mt-2 text-xs text-muted">
            {data.resistency === null ? "Tick a negative habit for a few days to see this." : "How often you resist your negative habits."}
          </p>
        </Card>
      </div>
    </div>
  );
}
