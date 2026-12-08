"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BatteryLow,
  Briefcase,
  ChevronLeft,
  Circle,
  CircleCheck,
  ClipboardList,
  CloudRain,
  Feather,
  Frown,
  Heart,
  History,
  Layers,
  Meh,
  MoonStar,
  PieChart,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Smile,
  SmilePlus,
  Brain,
  Target,
  TrendingUp,
  Construction,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { Decor } from "@/components/Decor";
import { Button, ErrorCard, FormAlert, Loading } from "@/components/ui";
import { ApiError, postDailyLog } from "@/lib/api";
import { MSG } from "@/lib/messages";
import { invalidate, setQueryData, useQuery } from "@/lib/query";
import { useSlow } from "@/lib/useSlow";
import type { DailyLog, FrictionOutcome, Level, Mood, OutcomePrompt, Progress, Stress, Workload, YesterdayRating } from "@/types";

/** SRS FR-07: sleep is logged in half-hour steps between 4 and 10 hours. */
const SLEEP_MIN = 4;
const SLEEP_MAX = 10;

type Choice<T extends string> = { value: T; icon: LucideIcon; color: string; label?: string };

const STRESS: Choice<Stress>[] = [
  { value: "Low", icon: Smile, color: "green" },
  { value: "Medium", icon: Meh, color: "orange" },
  { value: "High", icon: Frown, color: "red" },
];
const WORKLOAD: Choice<Workload>[] = [
  { value: "Light", icon: Feather, color: "green" },
  { value: "Moderate", icon: Scale, color: "teal" },
  { value: "Heavy", icon: ShoppingBag, color: "red" },
];
const MOOD: Choice<Mood>[] = [
  { value: "Good", icon: Smile, color: "green" },
  { value: "Neutral", icon: Meh, color: "violet" },
  { value: "Low", icon: Frown, color: "red" },
];
const PROGRESS: Choice<Progress>[] = [
  { value: "Nothing started", icon: Circle, color: "slate" },
  { value: "Partially done", icon: PieChart, color: "blue" },
  { value: "Most tasks done", icon: CircleCheck, color: "green" },
];

/* "How did yesterday go?": the student's own rating, saved as ground truth for retraining. */
const LEVELS: Choice<Level>[] = [
  { value: "Low", icon: Frown, color: "red" },
  { value: "Medium", icon: Meh, color: "orange" },
  { value: "High", icon: Smile, color: "green" },
];
const FRICTIONS: Choice<FrictionOutcome>[] = [
  { value: "Fatigue", icon: BatteryLow, color: "orange" },
  { value: "Distraction", icon: Smartphone, color: "blue" },
  { value: "Low Motivation", icon: CloudRain, color: "violet" },
  { value: "Cognitive Overload", icon: Layers, color: "red" },
  { value: "None", icon: CircleCheck, color: "green", label: "Nothing really" },
];

const SELECTED: Record<string, string> = {
  green: "border-green-400 bg-green-50 text-green-800",
  orange: "border-orange-400 bg-orange-50 text-orange-800",
  red: "border-red-400 bg-red-50 text-red-800",
  teal: "border-teal-400 bg-teal-50 text-teal-800",
  violet: "border-violet-400 bg-violet-50 text-violet-800",
  blue: "border-brand-400 bg-brand-50 text-brand-800",
  slate: "border-slate-400 bg-slate-100 text-slate-800",
};
const ICON_COLOR: Record<string, string> = {
  green: "text-green-600",
  orange: "text-orange-500",
  red: "text-red-500",
  teal: "text-teal-600",
  violet: "text-violet-600",
  blue: "text-brand-600",
  slate: "text-slate-500",
};

function Row<T extends string>({
  icon: Icon,
  iconBg,
  title,
  hint,
  choices,
  value,
  onChange,
  wide = false,
}: {
  icon: LucideIcon;
  iconBg: string;
  title: string;
  hint: string;
  choices: Choice<T>[];
  value: T | null;
  onChange: (v: T) => void;
  /** More than three choices: wrap them in two columns on phones. */
  wide?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-white/95 p-4 shadow-sm sm:flex-row sm:items-center">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-center gap-3 sm:w-64">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
          <Icon className="h-6 w-6" aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-navy-900">{title}</p>
          <p className="text-xs text-muted">{hint}</p>
        </div>
      </div>
      <div className={wide ? "grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3" : "grid flex-1 grid-cols-3 gap-2"}>
        {choices.map((c) => {
          const active = value === c.value;
          const CIcon = c.icon;
          return (
            <button
              key={c.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(c.value)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2.5 text-xs font-medium transition sm:flex-row sm:gap-2 sm:text-sm ${
                active ? SELECTED[c.color] : "border-brand-100 bg-white text-navy-800 hover:border-brand-200"
              }`}
            >
              <CIcon className={`h-5 w-5 shrink-0 ${ICON_COLOR[c.color]}`} aria-hidden />
              {c.label ?? c.value}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function CheckInPage() {
  const router = useRouter();
  const { data: me, error: meError, reload: reloadMe } = useQuery("me");
  const { data: existing, error: logError, reload: reloadLog } = useQuery("todayLog");
  // Optional "How did yesterday go?" section. If it fails to load, the check-in still works without it.
  const { data: prompt, error: promptError } = useQuery("outcomePrompt");
  const promptReady = prompt !== undefined || !!promptError;

  const expired = meError?.status === 401 || logError?.status === 401;
  const needsOnboarding = me?.next === "onboarding";
  useEffect(() => {
    if (expired) router.replace("/login");
    else if (needsOnboarding) router.replace("/onboarding");
  }, [expired, needsOnboarding, router]);

  const error = meError ?? logError;
  if (error && !expired && (me === undefined || existing === undefined))
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <ErrorCard
          message={error.message}
          onRetry={() => {
            reloadMe();
            reloadLog();
          }}
        />
      </div>
    );
  if (!me || existing === undefined || !promptReady || needsOnboarding || expired) return <Loading />;
  return (
    <CheckInForm
      key={existing?.createdAt ?? "new"}
      existing={existing}
      prompt={promptError ? null : (prompt ?? null)}
      consent={me.retrainingConsent}
      name={me.fullName}
      onDone={() => router.push("/dashboard")}
    />
  );
}

/** Tap a selected chip again to clear it: every "yesterday" question is optional. */
const toggle =
  <T,>(set: (v: T | null) => void, current: T | null) =>
  (v: T) =>
    set(current === v ? null : v);

function CheckInForm({
  existing,
  prompt,
  consent,
  name,
  onDone,
}: {
  existing: DailyLog | null;
  prompt: OutcomePrompt | null;
  consent: boolean;
  name: string;
  onDone: () => void;
}) {
  const askYesterday = !!prompt?.logDate;
  const [yProductivity, setYProductivity] = useState<Level | null>(prompt?.outcome?.productivity ?? null);
  const [yFocus, setYFocus] = useState<Level | null>(prompt?.outcome?.focus ?? null);
  const [yFriction, setYFriction] = useState<FrictionOutcome | null>(prompt?.outcome?.friction ?? null);
  const [stress, setStress] = useState<Stress | null>(existing?.stress ?? null);
  const [workload, setWorkload] = useState<Workload | null>(existing?.workload ?? null);
  const [mood, setMood] = useState<Mood | null>(existing?.mood ?? null);
  const [progress, setProgress] = useState<Progress | null>(existing?.progress ?? null);
  const [sleep, setSleep] = useState(existing ? Math.min(SLEEP_MAX, Math.max(SLEEP_MIN, existing.sleepHours)) : 7);
  const [saving, setSaving] = useState(false);
  const slow = useSlow(saving, 8000);
  const [error, setError] = useState("");
  const complete = stress && workload && mood && progress;
  const touched = stress || workload || mood || progress || sleep !== 7;

  async function submit() {
    if (!complete || saving) return;
    setSaving(true);
    setError("");
    try {
      // Saves the check-in and returns the refreshed dashboard (the backend runs the models).
      let yesterday: YesterdayRating | undefined;
      if (askYesterday && (yProductivity || yFocus || yFriction)) {
        yesterday = {};
        if (yProductivity) yesterday.productivity = yProductivity;
        if (yFocus) yesterday.focus = yFocus;
        if (yFriction) yesterday.friction = yFriction;
      }
      const dashboard = await postDailyLog({ stress, workload, mood, progress, sleepHours: sleep, ...(yesterday && { yesterday }) });
      setQueryData("dashboard", dashboard);
      invalidate("todayLog", "outcomePrompt", "forecast", "notifications", "habits", "weeklyReport", "consistencyHistory", "logHistory");
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : MSG.server);
      setSaving(false);
    }
  }

  function clearAnswers() {
    setStress(null);
    setWorkload(null);
    setMood(null);
    setProgress(null);
    setSleep(7);
  }

  const pct = ((sleep - SLEEP_MIN) / (SLEEP_MAX - SLEEP_MIN)) * 100;

  return (
    <div className="flex flex-1 flex-col">
      <Decor />
      <main className="animate-fade-up mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Link href="/dashboard" className="mb-4 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50">
          <ChevronLeft className="h-4 w-4" aria-hidden /> Back to dashboard
        </Link>
        <div className="text-center">
          <Logo stacked href="/dashboard" />
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Welcome Back, {name.split(" ")[0]}</h1>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-muted">
            Let&apos;s quickly understand your day <Heart className="h-4 w-4 text-brand-600" aria-hidden />
          </p>
        </div>

        {existing && (
          <p className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-center text-sm text-navy-800">
            <span className="font-semibold">You already checked in today</span> at{" "}
            {new Date(existing.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. Change any answer below and save, or clear
            your answers to start over.
          </p>
        )}

        <div className="mt-8 space-y-3">
          <Row icon={Brain} iconBg="bg-orange-50 text-orange-600" title="Stress Level" hint="How stressed do you feel today?" choices={STRESS} value={stress} onChange={setStress} />
          <Row icon={Briefcase} iconBg="bg-teal-50 text-teal-600" title="Workload" hint="How heavy is your workload today?" choices={WORKLOAD} value={workload} onChange={setWorkload} />
          <Row icon={SmilePlus} iconBg="bg-violet-50 text-violet-600" title="Mood Today" hint="How would you describe your mood?" choices={MOOD} value={mood} onChange={setMood} />
          <Row icon={ClipboardList} iconBg="bg-brand-50 text-brand-600" title="Work Progress" hint="How much have you completed today?" choices={PROGRESS} value={progress} onChange={setProgress} />

          <div className="flex flex-col gap-3 rounded-2xl border border-brand-100 bg-white/95 p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 sm:w-64">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                <MoonStar className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <p className="font-semibold text-navy-900">Sleep Hours</p>
                <p className="text-xs text-muted">How many hours did you sleep last night?</p>
              </div>
            </div>
            <div className="flex-1 px-1 pt-7">
              <div className="relative">
                <span
                  className="absolute -top-8 -translate-x-1/2 rounded-md bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white"
                  style={{ left: `${pct}%` }}
                >
                  {sleep.toFixed(1)} hrs
                </span>
                <input
                  type="range"
                  min={SLEEP_MIN}
                  max={SLEEP_MAX}
                  step={0.5}
                  value={sleep}
                  onChange={(e) => setSleep(Number(e.target.value))}
                  aria-label="Sleep hours"
                  className="w-full accent-brand-600"
                />
              </div>
              <div className="flex justify-between text-xs text-muted">
                <span>{SLEEP_MIN} hrs</span>
                <span>{(SLEEP_MIN + SLEEP_MAX) / 2} hrs</span>
                <span>{SLEEP_MAX} hrs</span>
              </div>
            </div>
          </div>
        </div>

        {askYesterday && prompt?.logDate && (
          <section aria-labelledby="yesterday-title" className="mt-8 rounded-3xl border border-brand-100 bg-brand-50/60 p-4 sm:p-5">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-600">
                <History className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 id="yesterday-title" className="font-semibold text-navy-900">
                  How did yesterday go?{" "}
                  <span className="text-sm font-normal text-muted">
                    ({new Date(`${prompt.logDate}T12:00:00`).toLocaleDateString([], { weekday: "long" })}, optional)
                  </span>
                </h2>
                <p className="text-sm text-muted">Your honest answer teaches LifeFriction what really works for you. Skip anything you&apos;re unsure about.</p>
              </div>
            </div>
            <div className="space-y-3">
              <Row icon={TrendingUp} iconBg="bg-brand-50 text-brand-600" title="Productivity" hint="How productive were you yesterday?" choices={LEVELS} value={yProductivity} onChange={toggle(setYProductivity, yProductivity)} />
              <Row icon={Target} iconBg="bg-teal-50 text-teal-600" title="Focus" hint="How well could you focus yesterday?" choices={LEVELS} value={yFocus} onChange={toggle(setYFocus, yFocus)} />
              <Row icon={Construction} iconBg="bg-orange-50 text-orange-600" title="What got in your way?" hint="Pick the biggest one" choices={FRICTIONS} value={yFriction} onChange={toggle(setYFriction, yFriction)} wide />
            </div>
            {!consent && (
              <p className="mt-3 text-xs text-muted">
                To let these answers improve the models, turn on <span className="font-medium">Help improve predictions</span> in{" "}
                <Link href="/settings" className="font-medium text-brand-700 underline">
                  Settings
                </Link>
                .
              </p>
            )}
          </section>
        )}

        <div className="mt-8 text-center">
          {error && (
            <div className="mx-auto mb-4 max-w-sm text-left">
              <FormAlert>{error}</FormAlert>
            </div>
          )}
          <Button size="lg" className="w-full max-w-sm" disabled={!complete || saving} onClick={submit}>
            {saving ? "Analyzing your day…" : existing ? "Update & go to Dashboard" : "Continue to Dashboard"}{" "}
            {!saving && <ArrowRight className="h-5 w-5" aria-hidden />}
          </Button>
          {slow && (
            <p role="status" className="mt-2 max-w-sm text-xs text-muted">
              Waking up the server, this can take up to a minute the first time. Please keep this page open.
            </p>
          )}
          {!complete && <p className="mt-2 text-xs text-muted">Answer all four questions to continue.</p>}
          {touched && (
            <button type="button" onClick={clearAnswers} className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-brand-50">
              <RotateCcw className="h-4 w-4" aria-hidden /> Clear answers
            </button>
          )}
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Your data is private and secure.
          </p>
        </div>
      </main>
    </div>
  );
}
