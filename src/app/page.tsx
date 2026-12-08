import { Activity, Brain, HeartHandshake, LineChart, Sparkles, Stethoscope, Timer, TrendingUp } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Decor } from "@/components/Decor";
import { ButtonLink } from "@/components/ui";

const PILLARS = [
  {
    icon: Stethoscope,
    title: "Diagnose",
    q: "What problem is happening?",
    text: "Detects your friction type — fatigue, distraction, low motivation or cognitive overload.",
  },
  {
    icon: TrendingUp,
    title: "Predict",
    q: "What will happen next?",
    text: "Forecasts low, medium or high productivity and focus days before they happen.",
  },
  {
    icon: HeartHandshake,
    title: "Prescribe",
    q: "What should we do about it?",
    text: "Delivers the right micro-action at the right time — or opens Vent Mode when you need to talk.",
  },
];

const FEATURES = [
  { icon: Timer, title: "5-second daily check-in", text: "Sleep, stress, mood, workload and progress. That's it." },
  { icon: Activity, title: "Consistency Score", text: "Habit strength that grows as you show up — a missed day never resets you to zero." },
  { icon: LineChart, title: "Explained predictions", text: "See your top driver and top affector in plain language, not just a number." },
  { icon: Brain, title: "AI Coach & Vent Mode", text: "A context-aware coach that already knows how your week is going." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <Decor />
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <div className="flex items-center gap-2">
          <ButtonLink href="/login" variant="ghost">
            Log in
          </ButtonLink>
          <ButtonLink href="/signup">Get started</ButtonLink>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4">
        <section className="animate-fade-up py-14 text-center sm:py-20">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> AI-powered behavioral coach for students
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-navy-900 sm:text-6xl">
            Understand <span className="text-brand-600">why</span> you struggle — not just what you missed.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
            LifeFriction reads the real-life friction behind your productivity — tiredness, distraction, stress — predicts
            tough days before they happen, and gives you support that actually fits your situation.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/signup" size="lg">
              Start for free
            </ButtonLink>
            <ButtonLink href="/login" size="lg" variant="secondary">
              I already have an account
            </ButtonLink>
          </div>
        </section>

        <section className="grid gap-4 pb-14 md:grid-cols-3">
          {PILLARS.map(({ icon: Icon, title, q, text }) => (
            <div key={title} className="rounded-2xl border border-brand-100 bg-white/90 p-6 shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-100 text-brand-600">
                <Icon className="h-6 w-6" aria-hidden />
              </div>
              <h2 className="mt-4 text-xl font-bold text-navy-900">{title}</h2>
              <p className="text-sm font-medium text-brand-600">{q}</p>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </div>
          ))}
        </section>

        <section className="mb-16 rounded-3xl bg-navy-800 px-6 py-12 text-white sm:px-12">
          <h2 className="text-center text-2xl font-bold sm:text-3xl">Built around how students really work</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="h-7 w-7 text-brand-300" aria-hidden />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-brand-100/80">{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-brand-100 py-6 text-center text-xs text-muted">
        <p className="italic">LifeFriction. Focus on Progress, Not Perfection.</p>
        <p className="mt-1">
          Vent Mode is a behavioral coach, not a replacement for a certified psychologist or professional therapy.
        </p>
      </footer>
    </div>
  );
}
