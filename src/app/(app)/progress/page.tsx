"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, MessageSquareQuote, Star, TrendingUp } from "lucide-react";
import { Card, ErrorCard, Loading, PageTitle } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { FrictionBadge } from "@/components/FrictionBadge";
import { LEVEL_GRADIENT, LEVEL_ON_COLOR } from "@/components/LevelCard";
import { ApiError, getWeeklyReport } from "@/lib/api";
import { MSG } from "@/lib/messages";
import { useQuery } from "@/lib/query";
import type { DailyLog, Level, WeeklyReport } from "@/types";

/** How many weeks back the report can be browsed. */
const MAX_WEEKS_BACK = 12;
const HISTORY_PAGE = 10;

/** Dates are local calendar days ("YYYY-MM-DD"): read them at noon so no timezone shifts the day. */
const asDate = (iso: string) => new Date(`${iso}T12:00:00`);
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => {
  const d = asDate(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", opts);
};
function addDays(iso: string, days: number) {
  const d = asDate(iso);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function LevelPill({ level }: { level: Level }) {
  const [from, to] = LEVEL_GRADIENT[level];
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: `linear-gradient(135deg, ${from}, ${to})`, color: LEVEL_ON_COLOR[level] }}>
      {level}
    </span>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-white/70 p-4 ring-1 ring-brand-100">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

/* ---------------- weekly report (FR-23) ---------------- */

function WeeklyReportCard() {
  const { data: current, error, reload } = useQuery("weeklyReport");
  const [back, setBack] = useState(0); // 0 = this week, 1 = last week, ...
  const [past, setPast] = useState<Record<string, WeeklyReport | string>>({}); // week start -> report, or an error message

  const weekStart = current && back > 0 ? addDays(current.weekStart, -7 * back) : null;
  const pastEntry = weekStart ? past[weekStart] : undefined;

  useEffect(() => {
    if (!weekStart || pastEntry !== undefined) return;
    let live = true;
    getWeeklyReport(weekStart).then(
      (r) => live && setPast((p) => ({ ...p, [weekStart]: r })),
      (err: unknown) => live && setPast((p) => ({ ...p, [weekStart]: err instanceof ApiError ? err.message : MSG.server })),
    );
    return () => {
      live = false;
    };
  }, [weekStart, pastEntry]);

  if (error && !current) return <ErrorCard message={error.message} onRetry={reload} />;

  const report = back === 0 ? current : typeof pastEntry === "object" ? pastEntry : undefined;
  const pastError = typeof pastEntry === "string" ? pastEntry : "";
  const shownStart = back === 0 ? current?.weekStart : weekStart;
  const range = shownStart ? `${fmt(shownStart, { month: "short", day: "numeric" })} – ${fmt(addDays(shownStart, 6), { month: "short", day: "numeric" })}` : "";

  return (
    <Card glass>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Weekly report</h2>
          <p className="text-sm text-muted">{back === 0 ? "This week" : back === 1 ? "Last week" : `${back} weeks ago`}{range && ` · ${range}`}</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setBack((b) => b + 1)}
            disabled={!current || back >= MAX_WEEKS_BACK}
            className="flex h-9 w-9 items-center justify-center rounded-full text-navy-700 ring-1 ring-brand-100 hover:bg-brand-50 disabled:opacity-40"
            aria-label="Previous week"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setBack((b) => Math.max(0, b - 1))}
            disabled={back === 0}
            className="flex h-9 w-9 items-center justify-center rounded-full text-navy-700 ring-1 ring-brand-100 hover:bg-brand-50 disabled:opacity-40"
            aria-label="Next week"
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>

      {pastError ? (
        <p className="mt-4 text-sm text-muted">
          {pastError}{" "}
          <button
            type="button"
            className="font-semibold text-brand-600 underline"
            onClick={() =>
              setPast((p) => {
                const rest = { ...p };
                delete rest[weekStart!];
                return rest;
              })
            }
          >
            Retry
          </button>
        </p>
      ) : !report ? (
        <p className="mt-4 text-sm text-muted">Loading the report…</p>
      ) : !report.available || !report.avgProductivity || !report.avgFocus ? (
        <div className="mt-4 rounded-xl bg-white/50 px-4 py-6 text-center text-sm text-muted ring-1 ring-white/70">
          <p>{report.message || "Not enough check-ins this week for a full report."}</p>
          <p className="mt-1">
            {report.checkins} check-in{report.checkins === 1 ? "" : "s"} so far. The report needs 3.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat label="Check-ins">
            <p className="text-2xl font-bold text-navy-900">
              {report.checkins} <span className="text-base font-medium text-muted">/ 7 days</span>
            </p>
          </Stat>
          <Stat label="Avg productivity">
            <p className="flex items-center gap-2 text-2xl font-bold text-navy-900">
              {report.avgProductivity.pct} <LevelPill level={report.avgProductivity.level} />
            </p>
          </Stat>
          <Stat label="Avg focus">
            <p className="flex items-center gap-2 text-2xl font-bold text-navy-900">
              {report.avgFocus.pct} <LevelPill level={report.avgFocus.level} />
            </p>
          </Stat>
          <Stat label="Best day">
            <p className="flex items-center gap-2 font-semibold text-navy-900">
              <Star className="h-4 w-4 text-amber-500" aria-hidden />
              {report.bestDay ? `${report.bestDay.label}, ${fmt(report.bestDay.date, { month: "short", day: "numeric" })}` : "–"}
            </p>
          </Stat>
          <Stat label="Most common friction">
            {report.mostFrequentFriction ? <FrictionBadge friction={report.mostFrequentFriction} /> : <p className="font-semibold text-navy-900">None stood out</p>}
          </Stat>
          <Stat label="Consistency this week">
            <p className="font-semibold text-navy-900">
              {report.consistencyChange > 0 ? `+${report.consistencyChange} points` : report.consistencyChange === 0 ? "Holding steady" : `${report.consistencyChange} points`}
            </p>
            <p className="mt-0.5 text-xs text-muted">{report.consistencyChange >= 0 ? "Showing up is paying off." : "A slower week doesn't erase your progress."}</p>
          </Stat>
        </div>
      )}
    </Card>
  );
}

/* ---------------- consistency over time (7.8 FE-4) ---------------- */

function ConsistencyHistoryCard() {
  const { data, error, reload } = useQuery("consistencyHistory");
  const [days, setDays] = useState<30 | 90>(30);

  if (error && !data) return <ErrorCard message={error.message} onRetry={reload} />;

  const points = (data ?? []).slice(-days);
  // Label about 6 evenly spaced days so the axis stays readable on a phone.
  const every = Math.max(1, Math.ceil(points.length / 6));
  const series = points.map((p, i) => ({
    label: i % every === 0 || i === points.length - 1 ? fmt(p.date, { month: "short", day: "numeric" }) : "",
    title: fmt(p.date, { month: "short", day: "numeric" }),
    value: p.score,
  }));
  // Don't label the second-to-last tick when it would crowd the final one.
  for (let i = series.length - 2; i >= 0 && i > series.length - 1 - Math.ceil(every / 2); i--) series[i].label = "";

  return (
    <Card glass>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-navy-900">
            <TrendingUp className="h-5 w-5 text-brand-600" aria-hidden /> Consistency over time
          </h2>
          <p className="text-sm text-muted">Your habit strength. A missed day only lowers it a little.</p>
        </div>
        <div className="inline-flex rounded-full bg-white p-1 shadow-sm ring-1 ring-brand-100" role="group" aria-label="Range">
          {([30, 90] as const).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={days === n}
              onClick={() => setDays(n)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${days === n ? "bg-navy-800 text-white" : "text-navy-700 hover:bg-brand-50"}`}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        {!data ? (
          <p className="py-8 text-center text-sm text-muted">Loading…</p>
        ) : series.length < 2 ? (
          <p className="rounded-xl bg-white/50 px-4 py-8 text-center text-sm text-muted ring-1 ring-white/70">Your consistency chart appears after a couple of days.</p>
        ) : (
          <TrendChart label={`Consistency Score, last ${days} days`} data={series} dots={series.length <= 31} />
        )}
      </div>
    </Card>
  );
}

/* ---------------- check-in history (GET /api/logs) ---------------- */

function LogRow({ log }: { log: DailyLog }) {
  const o = log.outcome;
  const rated = o && (o.productivity || o.focus || o.friction);
  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold text-navy-900">{fmt(log.logDate, { weekday: "short", month: "short", day: "numeric" })}</p>
        <p className="text-xs text-muted">{log.timeBucket}</p>
      </div>
      <p className="mt-1 text-sm text-navy-800">
        {log.sleepHours} h sleep · {log.stress} stress · {log.workload} workload · {log.mood} mood · {log.progress}
      </p>
      {rated && (
        <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
          <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            Your rating:{" "}
            {[o.productivity && `productivity ${o.productivity}`, o.focus && `focus ${o.focus}`, o.friction && (o.friction === "None" ? "nothing got in the way" : o.friction)]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </p>
      )}
    </li>
  );
}

function HistoryCard() {
  const { data: logs, error, reload } = useQuery("logHistory");
  const [shown, setShown] = useState(HISTORY_PAGE);

  if (error && !logs) return <ErrorCard message={error.message} onRetry={reload} />;

  return (
    <Card glass className="overflow-hidden p-0">
      <div className="px-5 pt-5">
        <h2 className="flex items-center gap-2 text-xl font-bold text-navy-900">
          <ClipboardList className="h-5 w-5 text-brand-600" aria-hidden /> Check-in history
        </h2>
        <p className="text-sm text-muted">Your recent daily check-ins, newest first</p>
      </div>
      {!logs ? (
        <p className="px-5 py-8 text-center text-sm text-muted">Loading…</p>
      ) : logs.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-muted">No check-ins yet.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-brand-100 border-t border-brand-100 bg-white/60">
            {logs.slice(0, shown).map((log) => (
              <LogRow key={log.logDate} log={log} />
            ))}
          </ul>
          {shown < logs.length && (
            <button
              type="button"
              onClick={() => setShown((n) => n + HISTORY_PAGE)}
              className="w-full border-t border-brand-100 bg-white/60 py-3 text-sm font-semibold text-brand-600 hover:bg-brand-50"
            >
              Show more
            </button>
          )}
        </>
      )}
    </Card>
  );
}

export default function ProgressPage() {
  const { data: report, error } = useQuery("weeklyReport");
  if (!report && !error) return <Loading label="Gathering your progress…" />;

  return (
    <div className="animate-fade-up space-y-5">
      <PageTitle title="Your Progress" subtitle="Focus on progress, not perfection" />
      <p className="-mt-2 flex items-center justify-center gap-1.5 text-xs text-muted">
        <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Weeks run Monday to Sunday
      </p>
      <WeeklyReportCard />
      <ConsistencyHistoryCard />
      <HistoryCard />
    </div>
  );
}
