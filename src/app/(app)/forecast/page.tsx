"use client";

import { AlertTriangle, CalendarCheck, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";
import { ButtonLink, Card, ErrorCard, Loading, PageTitle } from "@/components/ui";
import { RadialScore } from "@/components/charts";
import { Chart, ChartLegends } from "@/components/chart/chart";
import { chartOptions } from "@/components/chart/options";
import { LEVEL_COLOR, LEVEL_GRADIENT, LEVEL_ON_COLOR, LevelCard, LevelLegend } from "@/components/LevelCard";
import { CoachWidget } from "@/components/CoachWidget";
import { FrictionBadge } from "@/components/FrictionBadge";
import { levelForScore } from "@/lib/normalize";
import { useQuery } from "@/lib/query";
import type { Level, LevelResult, RiskLevel } from "@/types";

const RISK_STYLE: Record<RiskLevel, string> = {
  Low: "bg-green-50 text-green-700 border-green-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  High: "bg-red-50 text-red-700 border-red-200",
};

/** "2026-12-09" -> "Wednesday, December 9" (read as a local calendar day, not UTC midnight). */
function dayName(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

/** Radial score colors follow the same High/Medium/Low gradients as the level cards. */
function ringLevel(value: number) {
  const level = levelForScore(value);
  const [from, to] = LEVEL_GRADIENT[level];
  return { level, from, to, onColor: LEVEL_ON_COLOR[level] };
}

const ORDER: Level[] = ["High", "Medium", "Low"];

/** The backend unlocks the forecast after this many check-ins (MSG-13b). */
const FORECAST_MIN_LOGS = 3;

/** How likely each level is: a 100% stacked bar per metric from the model's class probabilities (ApexCharts). */
function ProbabilityChart({ productivity, focus }: { productivity: LevelResult; focus: LevelResult }) {
  const pct = (r: LevelResult, l: Level) => Math.round(r.probs?.[l] ?? 0);
  const series = ORDER.map((l) => ({ name: l, data: [pct(productivity, l), pct(focus, l)] }));
  const options = chartOptions({
    colors: ORDER.map((l) => LEVEL_COLOR[l]),
    chart: { stacked: true, stackType: "100%" },
    plotOptions: { bar: { horizontal: true, barHeight: "46%", borderRadius: 0 } },
    xaxis: { categories: ["Productivity", "Focus"], max: 100, labels: { formatter: (v: string) => `${v}%` } },
    yaxis: { labels: { style: { fontSize: "13px", fontWeight: 500, colors: ["#1e3a5f"] } } },
    grid: { padding: { left: 4, right: 12 }, yaxis: { lines: { show: false } }, xaxis: { lines: { show: true } } },
    dataLabels: {
      enabled: true,
      formatter: (v: number) => (v >= 10 ? `${Math.round(v)}%` : ""),
      style: { fontSize: "12px", fontWeight: 600, colors: ORDER.map((l) => LEVEL_ON_COLOR[l]) },
      dropShadow: { enabled: false },
    },
    stroke: { width: 1, colors: ["#ffffff"] },
    tooltip: { y: { formatter: (v: number) => `${Math.round(v)}%` } },
  });
  const summary = ORDER.map((l) => `${l}: productivity ${pct(productivity, l)}%, focus ${pct(focus, l)}%`).join("; ");
  return <Chart type="bar" series={series} options={options} height={170} label={`How likely each level is tomorrow. ${summary}`} />;
}

export default function ForecastPage() {
  const { data: f, error, reload } = useQuery("forecast");
  const { data: me } = useQuery("me");
  // Only for the "not ready yet" card: how many check-ins exist and whether today's is done.
  const { data: dash } = useQuery("dashboard");

  if (error && !f) return <ErrorCard message={error.message} onRetry={reload} />;
  if (!f) return <Loading label="Building your forecast…" />;

  if (!f.available || !f.productivity || !f.focus) {
    // Only offer the check-in when today's isn't done yet (it used to look like going back to onboarding).
    const checkedIn = dash?.hasLogToday ?? false;
    const done = dash ? Math.min(dash.totalLogs, FORECAST_MIN_LOGS) : null;
    return (
      <div className="animate-fade-up">
        <PageTitle title="Next Day Predictions" />
        <Card className="mx-auto max-w-md text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">
            <CalendarCheck className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-3 font-semibold text-navy-900">{f.message || "Complete a few check-ins to unlock predictions."}</p>
          {done !== null && done < FORECAST_MIN_LOGS && (
            <div className="mx-auto mt-4 max-w-56">
              <div className="flex gap-1.5" aria-hidden>
                {Array.from({ length: FORECAST_MIN_LOGS }, (_, i) => (
                  <span key={i} className={`h-1.5 flex-1 rounded-full ${i < done ? "bg-brand-600" : "bg-brand-100"}`} />
                ))}
              </div>
              <p className="mt-1.5 text-sm text-muted">
                {done} of {FORECAST_MIN_LOGS} check-ins done
              </p>
            </div>
          )}
          {checkedIn ? (
            <>
              <p className="mt-4 text-sm text-muted">You&apos;ve checked in today. Come back tomorrow for your next check-in.</p>
              <ButtonLink href="/dashboard" variant="secondary" className="mt-4">
                Back to Today
              </ButtonLink>
            </>
          ) : (
            <ButtonLink href="/check-in" className="mt-5">
              Do today&apos;s check-in
            </ButtonLink>
          )}
        </Card>
      </div>
    );
  }

  const rings = [
    { value: f.productivity.pct, label: "Productivity Forecast" },
    { value: f.focus.pct, label: "Focus Forecast" },
    ...(f.consistency !== null ? [{ value: f.consistency, label: "Consistency Score" }] : []),
    ...(f.resistency !== null ? [{ value: f.resistency, label: "Resistance Score" }] : []),
  ];
  const first = me?.fullName.split(" ")[0] ?? "";
  const hasProbs = !!(f.productivity.probs || f.focus.probs);

  return (
    <div className="animate-fade-up">
      <PageTitle
        title="Next Day Predictions"
        subtitle={`What ${f.date && dayName(f.date) ? dayName(f.date) : "tomorrow"} is likely to look like, based on your recent check-ins`}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <LevelCard title="Productivity" level={f.productivity.level} score={f.productivity.pct} />
            <LevelCard title="Focus" level={f.focus.level} score={f.focus.pct} />
          </div>
          <LevelLegend />

          {(f.friction || f.procrastinationRisk) && (
            <Card className="flex flex-wrap items-center gap-x-8 gap-y-4">
              {f.friction && (
                <div>
                  <p className="text-sm font-medium text-muted">Likely friction tomorrow</p>
                  <FrictionBadge friction={f.friction} className="mt-2" />
                </div>
              )}
              {f.procrastinationRisk && (
                <div>
                  <p className="text-sm font-medium text-muted">Procrastination risk</p>
                  <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-sm font-semibold ${RISK_STYLE[f.procrastinationRisk]}`}>{f.procrastinationRisk}</span>
                </div>
              )}
              <p className="basis-full text-xs text-muted">Assumes tomorrow looks like your last few check-ins.</p>
            </Card>
          )}

          <Card>
            <h2 className="font-semibold text-navy-900">Next day overview</h2>
            <p className="text-sm text-muted">Tomorrow&apos;s predicted scores and your current habit scores</p>
            <div className="mt-5 grid grid-cols-2 justify-items-center gap-6 md:grid-cols-4">
              {rings.map((r) => (
                <RadialScore key={r.label} value={r.value} {...ringLevel(r.value)} label={r.label} />
              ))}
            </div>
          </Card>

          {hasProbs && (
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-navy-900">How likely is each level?</h3>
                  <p className="text-sm text-muted">The model&apos;s confidence for tomorrow</p>
                </div>
                <ChartLegends labels={ORDER} colors={ORDER.map((l) => LEVEL_COLOR[l])} />
              </div>
              <div className="mt-4">
                <ProbabilityChart productivity={f.productivity} focus={f.focus} />
              </div>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h3 className="font-semibold text-navy-900">Why this prediction?</h3>
              {!f.topDriver && !f.topAffector && f.explanationMessage && <p className="mt-2 text-sm text-muted">{f.explanationMessage}</p>}
              <div className="mt-3 space-y-3 text-sm">
                <p className="flex items-start gap-2">
                  <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                  <span><span className="font-semibold">Top driver:</span> {f.topDriver || "Not enough data yet"}</span>
                </p>
                <p className="flex items-start gap-2">
                  <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden />
                  <span><span className="font-semibold">Top affector:</span> {f.topAffector || "Nothing significant"}</span>
                </p>
              </div>
            </Card>
            <Card>
              <h3 className="font-semibold text-navy-900">Early warnings</h3>
              {f.warnings.length ? (
                <ul className="mt-3 space-y-2 text-sm">
                  {f.warnings.map((r) => (
                    <li key={r} className="flex items-start gap-2 text-navy-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden /> {r}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 flex items-center gap-2 text-sm text-green-700">
                  <ShieldCheck className="h-4 w-4" aria-hidden /> No procrastination or burnout signals right now.
                </p>
              )}
            </Card>
          </div>
        </div>

        <CoachWidget
          nudge={
            (f.consistency ?? 0) >= 70
              ? `Hello${first ? ` ${first}` : ""}, your Consistency Score is outstanding!`
              : f.topAffector
                ? `Heads up: ${f.topAffector.toLowerCase()} may affect tomorrow.`
                : `Hello${first ? ` ${first}` : ""}, ask me anything about your forecast.`
          }
        />
      </div>
    </div>
  );
}
