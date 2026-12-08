"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ArrowRight, BookOpen, Brain, Check, ChevronLeft, Heart, Loader2, Moon, Plus, ShieldCheck, Sparkles, Sprout, Target } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Decor } from "@/components/Decor";
import { Button, ErrorCard, FormAlert, Loading } from "@/components/ui";
import { FACTORS, GOALS, MAX_GOALS, MAX_GOAL_LENGTH, MAX_TYPES, TYPES, type Option } from "@/components/profileOptions";
import { ApiError, getHealth, putProfile } from "@/lib/api";
import { MSG } from "@/lib/messages";
import { invalidate, setQueryData, useQuery } from "@/lib/query";
import { useSlow } from "@/lib/useSlow";
import type { Profile } from "@/types";

// Class names must be written out in full: Tailwind only generates classes it finds literally in the source.
const TONES: Record<string, { border: string; selected: string; bg: string; text: string }> = {
  amber: { border: "border-amber-200", selected: "border-amber-300", bg: "bg-amber-50", text: "text-amber-600" },
  pink: { border: "border-pink-200", selected: "border-pink-300", bg: "bg-pink-50", text: "text-pink-600" },
  violet: { border: "border-violet-200", selected: "border-violet-300", bg: "bg-violet-50", text: "text-violet-600" },
  teal: { border: "border-teal-200", selected: "border-teal-300", bg: "bg-teal-50", text: "text-teal-600" },
  slate: { border: "border-slate-200", selected: "border-slate-300", bg: "bg-slate-50", text: "text-slate-600" },
};

const ANALYSIS = [
  { title: "Analyzing your responses", text: "Understanding your preferences and choices" },
  { title: "Identifying patterns", text: "Finding behavior trends and correlations" },
  { title: "Preparing your system", text: "Building your personalized experience" },
];

function Header({ step, onBack }: { step?: number; onBack?: () => void }) {
  return (
    <div className="grid grid-cols-3 items-start px-4 pt-5 sm:px-8">
      <div>
        {onBack && (
          <button onClick={onBack} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">
            <ChevronLeft className="h-5 w-5" aria-hidden /> Back
          </button>
        )}
      </div>
      <div className="flex justify-center">
        <Logo stacked href="#" />
      </div>
      <div className="flex flex-col items-end gap-2">
        {step && (
          <>
            <div className="flex gap-1.5" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={`h-1.5 w-6 rounded-full sm:w-10 ${i <= step ? "bg-brand-600" : "bg-brand-100"}`} />
              ))}
            </div>
            <span className="text-sm font-medium text-brand-700">Step {step} of 4</span>
          </>
        )}
      </div>
    </div>
  );
}

function OptionCard({
  o,
  selected,
  onClick,
  style = "solid",
  className = "",
}: {
  o: Option;
  selected: boolean;
  onClick: () => void;
  style?: "solid" | "tone";
  className?: string;
}) {
  const Icon = o.icon;
  const tone = o.tone ? TONES[o.tone] : null;
  const solid = style === "solid" && selected;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative flex flex-col items-center rounded-2xl border-2 p-5 text-center transition hover:-translate-y-0.5 hover:shadow-md ${className} ${
        solid
          ? "border-brand-600 bg-brand-600 text-white shadow-lg shadow-brand-600/25"
          : selected && tone
            ? `${tone.selected} ${tone.bg} shadow-md`
            : `bg-white ${tone ? tone.border : "border-brand-100"}`
      }`}
    >
      {selected && (
        <span className={`absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full ${solid ? "bg-white text-brand-600" : "bg-brand-600 text-white"}`}>
          <Check className="h-4 w-4" aria-hidden />
        </span>
      )}
      <span className={`flex h-14 w-14 items-center justify-center rounded-full ${solid ? "bg-white text-brand-700" : tone ? `${tone.bg} ${tone.text}` : "bg-brand-50 text-brand-700"}`}>
        <Icon className="h-7 w-7" aria-hidden />
      </span>
      <span className={`mt-3 font-semibold ${solid ? "" : tone ? tone.text : "text-navy-900"}`}>{o.title}</span>
      <span className={`mt-1 text-sm ${solid ? "text-brand-50" : "text-muted"}`}>{o.text}</span>
    </button>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <Decor />
      {children}
    </div>
  );
}

/**
 * `/onboarding` is the first-run flow. `/onboarding?edit=1` (from Settings) reopens questions 1-3
 * prefilled from GET /api/profile and saves straight back, without the intro or the promise.
 */
export default function OnboardingPage() {
  return (
    <Suspense>
      <OnboardingGate />
    </Suspense>
  );
}

function OnboardingGate() {
  const edit = useSearchParams().get("edit") === "1";
  const { data: profile, error, reload } = useQuery("profile");
  if (edit && profile === undefined)
    return <Shell>{error ? <div className="flex flex-1 items-center justify-center px-4"><ErrorCard message={error.message} onRetry={reload} /></div> : <Loading />}</Shell>;
  return <Onboarding edit={edit} initial={edit ? (profile ?? null) : null} />;
}

const PRESET_GOALS = new Set(GOALS.map((g) => g.id));

function Onboarding({ edit, initial }: { edit: boolean; initial: Profile | null }) {
  const router = useRouter();
  const { data: me, error: meError, reload } = useQuery("me");
  const [step, setStep] = useState(edit ? 1 : 0);
  const [types, setTypes] = useState<string[]>(initial?.behaviorTypes.slice(0, MAX_TYPES) ?? []);
  const [factors, setFactors] = useState<string[]>(initial?.frictionFactors ?? []);
  const [otherFactor, setOtherFactor] = useState(initial?.otherFactor ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [goals, setGoals] = useState<string[]>(initial?.goals ?? []);
  const [customGoals, setCustomGoals] = useState<string[]>(initial?.goals.filter((g) => !PRESET_GOALS.has(g)) ?? []);
  const [goalInput, setGoalInput] = useState("");
  const [analysis, setAnalysis] = useState(0);
  const slow = useSlow(saving);

  // Wake the hosted API while the student answers, so saving the profile at the end is quick.
  useEffect(() => {
    getHealth().catch(() => undefined);
  }, []);

  // Someone who already finished onboarding has nothing to do here (only checked before they start).
  const alreadyDone = !edit && !!me?.onboarded && step === 0;
  useEffect(() => {
    if (alreadyDone) router.replace("/dashboard");
    else if (meError?.status === 401) router.replace("/login");
  }, [alreadyDone, meError, router]);

  useEffect(() => {
    if (step !== 4) return;
    const timers = [1200, 2400, 3600].map((ms, i) => setTimeout(() => setAnalysis(i + 1), ms));
    const done = setTimeout(() => setStep(5), 4300);
    return () => [...timers, done].forEach(clearTimeout);
  }, [step]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string, max = Infinity) => {
    if (list.includes(id)) set(list.filter((x) => x !== id));
    else if (list.length < max) set([...list, id]);
  };

  const back = () => (edit && step === 1 ? router.push("/settings") : setStep((s) => Math.max(0, s - 1)));
  const firstName = me?.fullName.split(" ")[0] ?? "";

  /** Turns the typed goal into its own selected card. Returns the goal list including it. */
  function addCustomGoal() {
    const text = goalInput.trim();
    if (!text) return goals;
    const existing = [...GOALS.map((g) => g.id), ...customGoals].find((g) => g.toLowerCase() === text.toLowerCase());
    const id = existing ?? text;
    if (!goals.includes(id) && goals.length >= MAX_GOALS) return goals; // full: the hint below explains
    if (!existing) setCustomGoals((c) => [...c, text]);
    const next = goals.includes(id) ? goals : [...goals, id];
    setGoals(next);
    setGoalInput("");
    return next;
  }

  /** Edit mode: save the changed answers and go back to Settings. */
  async function saveChanges(goalList: string[]) {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const saved = await putProfile({
        behaviorTypes: types,
        frictionFactors: factors,
        otherFactor: factors.includes("other") && otherFactor.trim() ? otherFactor.trim() : null,
        goals: goalList,
        commitmentAccepted: true,
      });
      setQueryData("profile", saved);
      router.push("/settings");
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : MSG.server);
      setSaving(false);
    }
  }

  async function agree() {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    try {
      await putProfile({
        behaviorTypes: types,
        frictionFactors: factors,
        otherFactor: factors.includes("other") && otherFactor.trim() ? otherFactor.trim() : null,
        goals,
        commitmentAccepted: true,
      });
      if (me) setQueryData("me", { ...me, onboarded: true, next: "check_in" });
      invalidate("me", "profile");
      router.push("/check-in");
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : MSG.server);
      setSaving(false);
    }
  }

  if (meError && !me && meError.status !== 401)
    return (
      <Shell>
        <div className="flex flex-1 items-center justify-center px-4">
          <ErrorCard message={meError.message} onRetry={reload} />
        </div>
      </Shell>
    );
  if (!me || alreadyDone)
    return (
      <Shell>
        <Loading />
      </Shell>
    );

  if (step === 0)
    return (
      <Shell>
        <main className="animate-fade-up flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <Logo stacked href="#" />
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-navy-900 sm:text-5xl">
            Let&apos;s understand
            <br />
            you better
          </h1>
          <p className="mt-3 text-muted">This helps us personalize your experience</p>
          <div className="relative my-10 flex items-center justify-center">
            <div className="flex h-40 w-40 items-center justify-center rounded-full bg-brand-100">
              <Sprout className="h-20 w-20 text-brand-600" aria-hidden />
            </div>
            {[Heart, BookOpen, Target, Moon, Brain].map((Icon, i) => {
              const pos = ["-left-24 top-0", "-left-32 top-24", "-left-10 -bottom-6", "-right-24 top-2", "-right-28 top-24"][i];
              return (
                <span key={i} className={`absolute ${pos} hidden h-12 w-12 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm sm:flex`}>
                  <Icon className="h-6 w-6" aria-hidden />
                </span>
              );
            })}
          </div>
          <Button size="lg" className="w-full max-w-xs" onClick={() => setStep(1)}>
            Start <ArrowRight className="h-5 w-5" aria-hidden />
          </Button>
        </main>
      </Shell>
    );

  if (step === 1 || step === 2)
    return (
      <Shell>
        <Header step={step} onBack={back} />
        <main key={step} className="animate-fade-up mx-auto w-full max-w-4xl flex-1 px-4 py-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
            {step === 1 ? "Which one describes you best?" : "What factors affect you the most?"}
          </h1>
          <p className="mt-2 text-muted">
            {step === 1 ? `This helps us understand your patterns better. Pick up to ${MAX_TYPES}.` : "Select all the friction factors that apply to you."}
          </p>
          {step === 1 && (
            <p className="mt-1 text-sm font-medium text-brand-700" aria-live="polite">
              {types.length}/{MAX_TYPES} selected{types.length >= MAX_TYPES && " — tap one to swap it"}
            </p>
          )}
          {/* flex-wrap + justify-center so an incomplete last row (e.g. 5 cards in step 1) is centered */}
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            {(step === 1 ? TYPES : FACTORS).map((o) => (
              <OptionCard
                key={o.id}
                o={o}
                className="w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
                style={step === 1 ? "solid" : "tone"}
                selected={(step === 1 ? types : factors).includes(o.id)}
                onClick={() => {
                  if (step !== 1) return toggle(factors, setFactors, o.id);
                  // At the limit, tapping another card swaps out the oldest pick instead of doing nothing.
                  if (!types.includes(o.id) && types.length >= MAX_TYPES) setTypes([...types.slice(1), o.id]);
                  else toggle(types, setTypes, o.id, MAX_TYPES);
                }}
              />
            ))}
          </div>
          {step === 2 && factors.includes("other") && (
            <div className="mx-auto mt-6 max-w-xl text-left">
              <label htmlFor="other-factor" className="mb-2 block text-sm font-semibold text-navy-800">
                Tell us more (optional)
              </label>
              <input
                id="other-factor"
                value={otherFactor}
                onChange={(e) => setOtherFactor(e.target.value)}
                maxLength={200}
                placeholder="What else affects your productivity?"
                className="w-full rounded-xl border-2 border-brand-200 bg-white px-4 py-3 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
              />
            </div>
          )}
          <Button size="lg" className="mt-8 w-full max-w-xs" disabled={(step === 1 ? types : factors).length === 0} onClick={() => setStep(step + 1)}>
            Next <ArrowRight className="h-5 w-5" aria-hidden />
          </Button>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Your answers are private and secure.
          </p>
        </main>
      </Shell>
    );

  if (step === 3)
    return (
      <Shell>
        <Header step={3} onBack={back} />
        <main className="animate-fade-up mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-600">
              <Target className="h-7 w-7" aria-hidden />
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">What is your main goal?</h1>
            <p className="mt-2 text-muted">Pick one or more goals, or type your own. This helps us personalize insights, predictions and support.</p>
          </div>
          <form
            className="mt-8"
            onSubmit={(e) => {
              e.preventDefault();
              addCustomGoal();
            }}
          >
            <label htmlFor="goal-input" className="mb-2 block text-sm font-semibold text-navy-800">
              My main goal is…
            </label>
            <div className="flex gap-2">
              <input
                id="goal-input"
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                maxLength={MAX_GOAL_LENGTH}
                placeholder="Type your goal here… e.g. Improve my CGPA this semester"
                className="min-w-0 flex-1 rounded-xl border-2 border-brand-200 bg-white px-4 py-3.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100"
              />
              <Button type="submit" variant="secondary" disabled={!goalInput.trim()} className="shrink-0">
                <Plus className="h-4 w-4" aria-hidden /> Add
              </Button>
            </div>
          </form>
          <p className="mt-6 text-sm font-semibold text-navy-800">
            Choose from suggestions{customGoals.length > 0 && " or your own goals"}{" "}
            <span className="font-medium text-brand-700" aria-live="polite">
              ({goals.length}/{MAX_GOALS}
              {goals.length >= MAX_GOALS && ", tap one to remove it"})
            </span>
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            {[
              ...GOALS,
              ...customGoals.map((g): Option => ({ id: g, title: g, text: "Your personal goal", icon: Sparkles })),
            ].map((o) => (
              <OptionCard
                key={o.id}
                o={o}
                className="w-[calc(50%-0.375rem)] lg:w-[calc(25%-0.5625rem)]"
                selected={goals.includes(o.id)}
                onClick={() => toggle(goals, setGoals, o.id, MAX_GOALS)}
              />
            ))}
          </div>
          <div className="mt-8 text-center">
            {saveError && (
              <div className="mx-auto mb-4 max-w-md text-left">
                <FormAlert>{saveError}</FormAlert>
              </div>
            )}
            <Button
              size="lg"
              className="w-full max-w-xs"
              disabled={(goals.length === 0 && !goalInput.trim()) || saving}
              onClick={() => {
                // A goal typed but not yet added still counts.
                const list = addCustomGoal();
                if (list.length === 0) return;
                if (edit) void saveChanges(list);
                else setStep(4);
              }}
            >
              {edit ? (saving ? "Saving…" : "Save changes") : "Next"} {!edit && <ArrowRight className="h-5 w-5" aria-hidden />}
            </Button>
            {slow && <p role="status" className="max-w-xs text-center text-xs text-muted">Waking up the server, this can take up to a minute the first time. Please keep this page open.</p>}
          </div>
        </main>
      </Shell>
    );

  if (step === 4)
    return (
      <Shell>
        <Header step={4} />
        <main className="animate-fade-up mx-auto w-full max-w-xl flex-1 px-4 py-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Analyzing you…</h1>
          <p className="mt-2 text-muted">Our AI is understanding your behavior patterns to personalize your experience.</p>
          <div className="relative mx-auto my-10 flex h-40 w-40 items-center justify-center">
            <span className="absolute inset-0 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600 [animation-duration:1.4s]" />
            <span className="flex h-28 w-28 items-center justify-center rounded-full bg-brand-100 text-brand-700">
              <Brain className="h-14 w-14" aria-hidden />
            </span>
          </div>
          <div className="divide-y divide-brand-100 rounded-2xl border border-brand-100 bg-white text-left shadow-sm">
            {ANALYSIS.map((a, i) => (
              <div key={a.title} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1">
                  <p className="font-semibold text-navy-900">{a.title}</p>
                  <p className="text-sm text-muted">{a.text}</p>
                </div>
                {analysis > i ? (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check className="h-4 w-4" aria-hidden />
                  </span>
                ) : analysis === i ? (
                  <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden />
                ) : (
                  <span className="h-7 w-7 rounded-full border-2 border-brand-100" />
                )}
              </div>
            ))}
          </div>
          <div className="mt-6 h-2 overflow-hidden rounded-full bg-brand-100">
            <div className="h-full rounded-full bg-brand-600 transition-all duration-700" style={{ width: `${(analysis / 3) * 100}%` }} />
          </div>
          <p className="mt-3 text-sm text-muted">This will just take a few moments…</p>
        </main>
      </Shell>
    );

  if (step === 5)
    return (
      <Shell>
        <Header />
        <main className="animate-fade-up flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-100 text-brand-600">
            <Check className="h-14 w-14" strokeWidth={2.5} aria-hidden />
          </span>
          <h1 className="mt-8 text-4xl font-bold tracking-tight text-navy-900">Your system is ready</h1>
          <p className="mt-3 text-lg text-muted">We&apos;ll help you stay consistent — your way.</p>
          <Button size="lg" className="mt-8 w-full max-w-xs" onClick={() => setStep(6)}>
            Continue <ArrowRight className="h-5 w-5" aria-hidden />
          </Button>
          <p className="mt-6 text-sm text-muted">Success! You are all set.</p>
        </main>
      </Shell>
    );

  return (
    <Shell>
      <main className="animate-fade-up flex flex-1 flex-col items-center justify-center px-4 py-12 text-center">
        <Heart className="h-10 w-10 text-brand-600" aria-hidden />
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">A Small Promise to Yourself</h1>
        <div className="mt-6 space-y-1.5 text-lg text-navy-800">
          <p>I don&apos;t need to be perfect. I just need to keep showing up.</p>
          <p>I will try, even on difficult days.</p>
          <p>I will not judge myself for slowing down.</p>
          <p>I will keep moving forward, one step at a time.</p>
        </div>
        {firstName && <p className="mt-6 text-lg italic text-navy-700">— {firstName}</p>}
        {saveError && (
          <div className="mt-6 w-full max-w-md text-left">
            <FormAlert>{saveError}</FormAlert>
          </div>
        )}
        <Button size="lg" className="mt-8 min-w-40" onClick={agree} disabled={saving}>
          {saving ? "Setting up your account…" : "I Agree"}
        </Button>
        {slow && <p role="status" className="mt-3 max-w-xs text-center text-xs text-muted">Waking up the server, this can take up to a minute the first time. Please keep this page open.</p>}
      </main>
    </Shell>
  );
}
