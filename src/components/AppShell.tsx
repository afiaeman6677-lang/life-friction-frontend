"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { BarChart3, CheckCircle2, ClipboardPen, MessageCircle, Settings, TrendingUp } from "lucide-react";
import { Logo } from "./Logo";
import { Decor } from "./Decor";
import { NotificationBell } from "./NotificationBell";
import { ErrorCard, Loading } from "./ui";
import { updateMe } from "@/lib/api";
import { setQueryData, useQuery } from "@/lib/query";
import { endSession } from "@/lib/session";

const NAV = [
  { href: "/dashboard", label: "Today", icon: CheckCircle2 },
  { href: "/habits", label: "Habits", icon: BarChart3 },
  { href: "/forecast", label: "Forecast", icon: TrendingUp },
  { href: "/coach", label: "AI Coach", icon: MessageCircle },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { data: me, error, reload } = useQuery("me");
  const { data: todayLog } = useQuery("todayLog");
  const router = useRouter();
  const pathname = usePathname();

  const expired = error?.status === 401;
  const needsOnboarding = me?.next === "onboarding";

  useEffect(() => {
    if (expired) {
      endSession(); // cookie without a valid Firebase session: log out fully so /login doesn't loop
      router.replace("/login");
    } else if (needsOnboarding) router.replace("/onboarding");
  }, [expired, needsOnboarding, router]);

  // Keep the account's timezone in step with the device, so "today" means the student's today (once per tab session).
  useEffect(() => {
    if (!me) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || tz === me.timezone || sessionStorage.getItem("lf_tz_synced")) return;
    sessionStorage.setItem("lf_tz_synced", "1");
    updateMe({ timezone: tz })
      .then((updated) => setQueryData("me", updated))
      .catch(() => undefined); // not critical: the X-Timezone header still applies per request
  }, [me]);

  if (error && !expired && !me) {
    return (
      <div className="flex flex-1 items-center justify-center px-4">
        <ErrorCard message={error.message} onRetry={reload} />
      </div>
    );
  }
  if (!me || needsOnboarding || expired) return <Loading label="Loading your space…" />;

  const loggedToday = !!todayLog;
  // todayLog is still loading: don't flash the "you haven't checked in" banner.
  const showReminder = todayLog === null;

  return (
    <div className="flex flex-1 flex-col">
      <Decor />
      <header className="sticky top-0 z-20 border-b border-brand-100/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Logo href="/dashboard" />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
                    active ? "bg-navy-800 text-white" : "text-navy-700 hover:bg-brand-50"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/check-in"
              title={loggedToday ? "Edit today's check-in" : "Do today's check-in"}
              aria-label={loggedToday ? "Edit today's check-in" : "Do today's check-in"}
              className={`flex items-center gap-1.5 rounded-full border px-2 py-2 text-sm font-medium transition lg:px-3.5 ${
                pathname.startsWith("/check-in")
                  ? "border-navy-800 bg-navy-800 text-white"
                  : "border-brand-200 bg-white text-navy-700 hover:bg-brand-50"
              }`}
            >
              <ClipboardPen className="h-4.5 w-4.5" aria-hidden />
              <span className="hidden lg:inline">{loggedToday ? "Edit check-in" : "Check-in"}</span>
            </Link>
            <NotificationBell />
            <Link
              href="/settings"
              className="relative block h-9 w-9 shrink-0 overflow-hidden rounded-full shadow-md shadow-brand-600/25 ring-2 ring-white transition hover:scale-105 hover:ring-brand-300"
              aria-label="Account"
            >
              {/* Placeholder picture until users can upload their own. */}
              <Image src="/avatar.svg" alt="" width={36} height={36} unoptimized className="h-full w-full object-cover" />
            </Link>
          </div>
        </div>
      </header>

      {showReminder && (
        <div className="mx-auto mt-4 w-full max-w-6xl px-4">
          <div className="flex flex-col items-start justify-between gap-3 rounded-2xl bg-brand-600 px-5 py-4 text-white sm:flex-row sm:items-center">
            <p className="text-sm">
              <span className="font-semibold">You haven&apos;t checked in today.</span> It takes 5 seconds and keeps your
              predictions accurate.
            </p>
            <Link href="/check-in" className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">
              Check in now
            </Link>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-12">{children}</main>

      <p className="hidden pb-6 text-center text-sm italic text-muted md:block">
        LifeFriction. Focus on Progress, Not Perfection.
      </p>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-100 bg-white/95 backdrop-blur md:hidden"
        aria-label="Main"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                  active ? "text-brand-600" : "text-muted"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
