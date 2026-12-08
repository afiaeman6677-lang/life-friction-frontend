"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowRight, BarChart3, CalendarDays, Check, RotateCcw, Sun, Lightbulb, MessageCircleHeart, MoonStar, Sunrise, Sunset, TrendingUp, TrendingDown } from "lucide-react";
import { Card, ErrorCard, Loading } from "@/components/ui";
import { Gauge, TrendChart } from "@/components/charts";
import { LEVEL_STROKE, LevelCard, LevelLegend } from "@/components/LevelCard";
import { markInterventionActed } from "@/lib/api";
import { levelForScore } from "@/lib/normalize";
import { setQueryData, useQuery } from "@/lib/query";
import { FrictionBadge } from "@/components/FrictionBadge";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good Morning" : h < 18 ? "Good Afternoon" : "Good Evening";
}

export default function DashboardPage() {
  const { data: d, error, reload } = useQuery("dashboard");
  const { data: me } = useQuery("me");
  const [metric, setMetric] = useState<"productivity" | "focus">("productivity");
  const [actedBusy, setActedBusy] = useState(false);

  if (error && !d) return <ErrorCard message={error.message} onRetry={reload} />;
  if (!d) return <Loading label="Analyzing your day…" />;

  const p = d.productivity;
  const f = d.focus;
  if (!d.lastLog || !p || !f)
    return (
      <Card className="mx-auto max-w-md text-center">
        {/* No log yet, or the analysis is "unavailable" (models still loading): the backend says which. */}
        <p className="text-navy-900">{d.lastLog ? d.message || "Insights are being prepared." : "No check-ins yet."}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
          {d.lastLog && (
            <button type="button" onClick={reload} className="inline-flex items-center gap-1 font-semibold text-brand-600">
              <RotateCcw className="h-4 w-4" aria-hidden /> Refresh
            </button>
          )}
          <Link href="/check-in" className="font-semibold text-brand-600">
            {d.lastLog ? (d.hasLogToday ? "Edit today's check-in →" : "Do today's check-in →") : "Do your first check-in →"}
          </Link>
        </div>
      </Card>
    );

  const first = me?.fullName.split(" ")[0] ?? "";
  const hour = new Date().getHours();
  const GreetIcon = hour < 12 ? Sunrise : hour < 18 ? Sun : MoonStar;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const vibe = p.level === "High" ? "You're doing great today" : p.level === "Medium" ? "You're doing okay today" : "Go easy on yourself today";
  const trend = d.trend;
  const values = trend.map((t) => t[metric]).filter((v): v is number => v !== null);
  const improving = values.length > 1 && values[values.length - 1] >= values[0];
  const ready = d.timeOfDay.filter((t) => t.enough);
  const best = d.bestBucket ? (ready.find((t) => t.bucket.toLowerCase() === d.bestBucket.toLowerCase()) ?? null) : null;
  const intervention = d.intervention;
  const acted = intervention?.actedOn ?? null;
  const log = d.lastLog;
  const insights = [
    ...d.insights,
    ...(best && best.avg > 0 ? [`You do your best work in the ${best.bucket.toLowerCase()}.`] : []),
    ...d.warnings,
  ].slice(0, 4);

  async function markActed(value: boolean) {
    if (actedBusy || !intervention) return;
    setActedBusy(true);
    try {
      // The intervention id is the log date it belongs to.
      await markInterventionActed(intervention.id || log.logDate, value);
      setQueryData("dashboard", (prev) =>
        prev?.intervention ? { ...prev, intervention: { ...prev.intervention, actedOn: value } } : prev!,
      );
    } catch {
      /* optional feedback: not worth interrupting the page */
    } finally {
      setActedBusy(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-5">
      {/* Hero: greeting, today's status and three quick stats (plain white card, client asked for fewer colors). */}
      <section aria-label="Greeting" className="animate-fade-up rounded-3xl border border-brand-100 bg-white p-6 shadow-sm shadow-brand-900/5 sm:p-8">
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_auto]">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
                            <Image src="/avatar.svg" alt="" width={72} height={72} unoptimized className="relative h-16 w-16 rounded-full ring-4 ring-brand-50 sm:h-[4.5rem] sm:w-[4.5rem]" />
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-brand-600 shadow-md ring-1 ring-brand-100">
                <GreetIcon className="h-4 w-4" aria-hidden />
              </span>
            </div>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                {today}
              </p>
              <h1 className="mt-2 text-2xl font-bold leading-tight text-navy-900 sm:text-4xl">
                {greeting()}
                {first && (
                  <>
                    , <span className="text-brand-600">{first}</span>
                  </>
                )}
              </h1>
              <p className="mt-1 text-base text-muted sm:text-lg">&ldquo;{vibe}&rdquo;</p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                {d.hasLogToday ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-green-600" aria-hidden /> Checked in today
                  </>
                ) : (
                  <>
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden /> Showing your last check-in ({log.logDate})
                  </>
                )}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {[
              { label: "Productivity", value: p.level, tone: LEVEL_STROKE[p.level] },
              { label: "Focus", value: f.level, tone: LEVEL_STROKE[f.level] },
              { label: "Consistency", value: `${d.consistency}`, tone: "#2458d8" },
            ].map((t, i) => (
              <div
                key={t.label}
                className="animate-pop rounded-2xl bg-canvas px-3 py-3 text-center ring-1 ring-brand-100 sm:px-5"
                style={{ animationDelay: `${250 + i * 110}ms` }}
              >
                <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">{t.label}</dt>
                <dd className="mt-1 flex items-center justify-center gap-1.5 text-lg font-bold text-navy-900 sm:text-xl">
                  <span className="h-2 w-2 rounded-full" style={{ background: t.tone }} aria-hidden />
                  {t.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {d.procrastinationBanner && (
        <div role="status" className="animate-fade-up flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3.5 text-amber-900 backdrop-blur">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden />
          <p>{d.procrastinationBanner}</p>
        </div>
      )}

      {/* Cards and their graph sit together so it's obvious the cards switch the graph (client feedback). */}
      <section className="space-y-3" aria-label="Today's productivity and focus">
        <p className="text-center text-sm text-muted">Tap a card to see its 7-day trend in the graph below.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <LevelCard title="Productivity" level={p.level} score={p.pct} selected={metric === "productivity"} onClick={() => setMetric("productivity")} delay={80} />
          <LevelCard title="Focus" level={f.level} score={f.pct} selected={metric === "focus"} onClick={() => setMetric("focus")} delay={160} />
        </div>
        <Card glass delay={240}>
          <h3 className="text-center text-xl font-bold text-navy-900">Detailed {metric === "productivity" ? "Productivity" : "Focus"} Trend</h3>
          <p className="mb-3 text-center text-sm text-muted">Last 7 days</p>
          {d.trendAvailable ? (
            <>
              <TrendChart
                label={`${metric} trend`}
                color={LEVEL_STROKE[metric === "productivity" ? p.level : f.level]}
                pointColor={(v) => LEVEL_STROKE[levelForScore(v)]}
                data={trend.map((t) => ({ label: t.label, value: t[metric] }))}
              />
              <div className="mt-3 flex flex-col items-center gap-2">
                <LevelLegend />
                <p className="text-center text-sm italic text-navy-700">
                  &ldquo;{metric === "productivity" ? "Productivity" : "Focus"} score {improving ? "improving" : "dipping — let's turn it around"}&rdquo;
                </p>
              </div>
            </>
          ) : (
            <p className="rounded-xl bg-white/50 px-4 py-8 text-center ring-1 ring-white/70 text-sm text-muted">{d.trendMessage || "Your 7-day trend appears after a few more check-ins."}</p>
          )}
        </Card>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card glass delay={300} className="lg:col-span-1">
          <p className="text-sm font-medium text-muted">Today&apos;s friction</p>
          {d.friction ? (
            <>
              <FrictionBadge friction={d.friction.label} className="mt-2" />
              {d.friction.confidence > 0 && <p className="mt-2 text-xs text-muted">{d.friction.confidence}% confidence</p>}
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">Not enough data to tell yet.</p>
          )}
          <p className="mt-3 text-sm text-navy-800">
            Based on {log.sleepHours} hrs sleep, {log.stress.toLowerCase()} stress, {log.workload.toLowerCase()} workload and {log.mood.toLowerCase()} mood.
          </p>
        </Card>
        <Card glass delay={360} className={`lg:col-span-2 ${intervention?.ventMode ? "border-violet-200 bg-violet-100/60" : ""}`}>
          <p className="text-sm font-medium text-muted">Today&apos;s intervention</p>
          {intervention ? (
            <>
              <h2 className="mt-1 text-xl font-bold text-navy-900">{intervention.title}</h2>
              <p className="mt-2 text-navy-800">{intervention.message}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link
                  href={intervention.ventMode ? "/coach?mode=vent" : "/coach"}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-800 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-900"
                >
                  <MessageCircleHeart className="h-4 w-4" aria-hidden />
                  {intervention.ventMode ? "Open Vent Mode" : "Talk to AI Coach"}
                </Link>
                {acted === null ? (
                  <span className="inline-flex items-center gap-1 text-sm text-muted">
                    <button type="button" disabled={actedBusy} onClick={() => markActed(true)} className="rounded-lg px-2 py-1 font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50">
                      I tried this
                    </button>
                    ·
                    <button type="button" disabled={actedBusy} onClick={() => markActed(false)} className="rounded-lg px-2 py-1 hover:bg-brand-50 disabled:opacity-50">
                      Not today
                    </button>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-sm text-green-700">
                    <Check className="h-4 w-4" aria-hidden /> {acted ? "Nice, you tried it." : "Thanks, noted."}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <h2 className="mt-1 text-xl font-bold text-navy-900">You&apos;re on track</h2>
              <p className="mt-2 text-navy-800">Keep the momentum and protect your best study window today.</p>
            </>
          )}
        </Card>
      </div>

      <Card glass delay={420}>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-navy-900">Consistency Score</h3>
            <Gauge value={d.consistency} from="#2458d8" to="#93c5fd" />
            <p className="mt-2 text-sm text-muted">{d.consistency >= 80 ? "Outstanding this week" : d.consistency >= 60 ? "Solid — keep showing up" : "Every check-in rebuilds it"}</p>
            <Link href="/progress" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
              <BarChart3 className="h-4 w-4" aria-hidden /> Weekly report &amp; history
            </Link>
          </div>
          <div className="text-center">
            <h3 className="text-lg font-semibold text-navy-900">Resistency Score</h3>
            {/* Same colors as Consistency (client request) */}
            <Gauge value={d.resistency ?? 0} from="#2458d8" to="#93c5fd" />
            <p className="mt-2 text-sm text-muted">
              {d.resistency === null
                ? "Track a negative habit to see this."
                : d.resistency >= 60
                  ? "Your resistance to negative habits is improving."
                  : "Small wins against bad habits add up."}
            </p>
          </div>
        </div>
      </Card>

      <div className="glass glass-hover animate-fade-up flex items-center gap-3 rounded-2xl px-5 py-4 text-navy-900" style={{ animationDelay: "480ms" }}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100/80 ring-1 ring-white"><Lightbulb className="h-5 w-5 text-amber-500" aria-hidden /></span>
        <p>
          <span className="font-semibold">Suggestion:</span> &ldquo;
          {d.suggestion || (f.level === "High" ? "Tackle your hardest task during your best time window" : "Try a short 20–25 min focus session")}
          &rdquo;
        </p>
      </div>

      <div>
        <h3 className="mb-3 text-xl font-bold text-navy-900">Productivity Key</h3>
        {!d.topDriver && !d.topAffector && d.explanationMessage && <p className="-mt-1 mb-3 text-sm text-muted">{d.explanationMessage}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Card glass delay={540} className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <TrendingUp className="h-6 w-6" aria-hidden />
            </span>
            <p className="text-navy-900">
              <span className="font-bold text-brand-700">TOP DRIVER:</span> {d.topDriver || "Not enough data yet"}
            </p>
          </Card>
          <Card glass delay={600} className="flex items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <TrendingDown className="h-6 w-6" aria-hidden />
            </span>
            <p className="text-navy-900">
              <span className="font-bold text-red-700">TOP AFFECTOR:</span> {d.topAffector || "Nothing significant"}
            </p>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card glass delay={660}>
          <h3 className="font-semibold text-navy-900">When you perform best</h3>
          <p className="text-sm text-muted">Average productivity by check-in time</p>
          {d.timeOfDayAvailable && d.timeOfDay.length ? (
            <div className="mt-4 space-y-3">
              {d.timeOfDay.map((t) => {
                const Icon = t.bucket === "Morning" ? Sunrise : t.bucket === "Afternoon" ? Sunset : MoonStar;
                return (
                  <div key={t.bucket} className="flex items-center gap-3">
                    <Icon className="h-5 w-5 text-brand-600" aria-hidden />
                    <span className="w-20 text-sm text-navy-800">{t.bucket}</span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/60 ring-1 ring-white/70">
                      <div className={`animate-grow h-full rounded-full ${best && t.bucket === best.bucket ? "bg-linear-to-r from-brand-500 to-brand-700" : "bg-brand-300"}`} style={{ width: `${t.enough ? t.avg : 0}%`, animationDelay: "800ms" }} />
                    </div>
                    <span className="w-10 text-right text-sm font-semibold text-navy-900" title={t.enough ? undefined : "Not enough data"}>{t.enough ? t.avg : "–"}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-white/50 px-4 py-6 text-center ring-1 ring-white/70 text-sm text-muted">{d.timeOfDayMessage || "Check in at different times of day to see when you perform best."}</p>
          )}
        </Card>
        <Card glass delay={720}>
          <h3 className="font-semibold text-navy-900">Behavioral insight</h3>
          <p className="text-sm text-muted">Patterns from your check-in history</p>
          {insights.length ? (
            <ul className="mt-4 space-y-2 text-sm text-navy-800">
              {insights.map((r) => (
                <li key={r}>• {r}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl bg-white/50 px-4 py-6 text-center ring-1 ring-white/70 text-sm text-muted">Insights appear as you build a few days of history.</p>
          )}
          <Link href="/forecast" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-600">
            See tomorrow&apos;s forecast <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Card>
      </div>
    </div>
  );
}
