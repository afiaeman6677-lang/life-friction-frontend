"use client";

import Link from "next/link";
import { AlertTriangle, BarChart3, CircleCheckBig, Crosshair, Hand, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";
import { Card, ErrorCard, Loading, PageTitle } from "@/components/ui";
import { Ring } from "@/components/charts";
import { LEVEL_COLOR, LEVEL_GRADIENT, LEVEL_ON_COLOR, LevelCard, LevelLegend } from "@/components/LevelCard";
import { CoachWidget } from "@/components/CoachWidget";
import { levelForScore } from "@/lib/normalize";
import { useQuery } from "@/lib/query";
import type { Level, LevelResult } from "@/types";

/** Ring colors follow the same High/Medium/Low gradients as the level cards. */
function ringLevel(value: number) {
  const level = levelForScore(value);
  const [from, to] = LEVEL_GRADIENT[level];
  return { level, from, to, onColor: LEVEL_ON_COLOR[level] };
}

const ORDER: Level[] = ["High", "Medium", "Low"];

/** How likely each level is: one stacked bar from the model's class probabilities. */
function ProbabilityBar({ title, result }: { title: string; result: LevelResult }) {
  const probs = result.probs;
  if (!probs) return null;
  const parts = ORDER.map((l) => ({ level: l, pct: Math.round(probs[l] ?? 0) })).filter((p) => p.pct > 0);
  if (!parts.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-navy-800">{title}</p>
      <div className="flex h-4 overflow-hidden rounded-full bg-brand-50" role="img" aria-label={`${title}: ${parts.map((p) => `${p.level} ${p.pct}%`).join(", ")}`}>
        {parts.map((p) => (
          <div key={p.level} style={{ width: `${p.pct}%`, background: LEVEL_COLOR[p.level] }} title={`${p.level} ${p.pct}%`} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">{parts.map((p) => `${p.level} ${p.pct}%`).join(" · ")}</p>
    </div>
  );
}

export default function ForecastPage() {
  const { data: f, error, reload } = useQuery("forecast");
  const { data: me } = useQuery("me");

  if (error && !f) return <ErrorCard message={error.message} onRetry={reload} />;
  if (!f) return <Loading label="Building your forecast…" />;

  if (!f.available || !f.productivity || !f.focus)
    return (
      <Card className="mx-auto max-w-md text-center">
        {f.message || "Complete a few check-ins to unlock predictions."}{" "}
        <Link href="/check-in" className="font-semibold text-brand-600">
          Check in →
        </Link>
      </Card>
    );

  const rings = [
    { value: f.productivity.pct, label: "Productivity Forecast", icon: <BarChart3 className="h-5 w-5" aria-hidden /> },
    { value: f.focus.pct, label: "Focus Forecast", icon: <Crosshair className="h-5 w-5" aria-hidden /> },
    ...(f.consistency !== null ? [{ value: f.consistency, label: "Consistency Score", icon: <CircleCheckBig className="h-5 w-5" aria-hidden /> }] : []),
    ...(f.resistency !== null ? [{ value: f.resistency, label: "Resistance Score", icon: <Hand className="h-5 w-5" aria-hidden /> }] : []),
  ];
  const first = me?.fullName.split(" ")[0] ?? "";
  const hasProbs = !!(f.productivity.probs || f.focus.probs);

  return (
    <div className="animate-fade-up">
      <PageTitle title="Next Day Predictions" subtitle="What tomorrow is likely to look like, based on your recent check-ins" />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <LevelCard title="Productivity" level={f.productivity.level} score={f.productivity.pct} />
            <LevelCard title="Focus" level={f.focus.level} score={f.focus.pct} />
          </div>
          <LevelLegend />

          <Card className="overflow-hidden p-0">
            <h2 className="bg-slate-200/70 px-5 py-3 text-center text-xl font-bold text-navy-900 sm:text-2xl">Next Day Percentage Overview</h2>
            <div className="grid grid-cols-2 justify-items-center gap-6 p-6 md:grid-cols-4">
              {rings.map((r) => (
                <Ring key={r.label} value={r.value} {...ringLevel(r.value)} label={r.label} icon={r.icon} />
              ))}
            </div>
          </Card>

          {hasProbs && (
            <Card>
              <h3 className="text-lg font-semibold text-navy-900">How likely is each level?</h3>
              <p className="text-sm text-muted">The model&apos;s confidence for tomorrow</p>
              <div className="mt-5 space-y-5">
                <ProbabilityBar title="Productivity" result={f.productivity} />
                <ProbabilityBar title="Focus" result={f.focus} />
              </div>
              <div className="mt-4">
                <LevelLegend />
              </div>
            </Card>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h3 className="font-semibold text-navy-900">Why this prediction?</h3>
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
