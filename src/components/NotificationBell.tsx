"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, ClipboardPen, FileText, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { markNotificationsRead } from "@/lib/api";
import { loadQuery, setQueryData, useQuery } from "@/lib/query";
import type { AppNotification } from "@/types";

const ICON: Record<AppNotification["kind"], { icon: LucideIcon; tone: string }> = {
  reminder: { icon: ClipboardPen, tone: "bg-brand-100 text-brand-700" },
  intervention: { icon: Sparkles, tone: "bg-violet-100 text-violet-700" },
  alert: { icon: AlertTriangle, tone: "bg-amber-100 text-amber-700" },
  milestone: { icon: Trophy, tone: "bg-green-100 text-green-700" },
  report: { icon: FileText, tone: "bg-teal-100 text-teal-700" },
};
const FALLBACK = ICON.reminder;

export function NotificationBell() {
  const { data, error } = useQuery("notifications");
  const { data: me } = useQuery("me");
  const [open, setOpen] = useState(false);
  /** Unread ids at the moment the panel opened, so they stay highlighted while it's open. */
  const [fresh, setFresh] = useState<string[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  const items = data ?? [];
  const unread = items.filter((n) => !n.read);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    if (!open) {
      const ids = unread.map((n) => n.id);
      setFresh(ids);
      loadQuery("notifications"); // pick up anything new since the page loaded
      if (ids.length) {
        markNotificationsRead(ids)
          .then(() => setQueryData("notifications", (prev) => (prev ?? []).map((n) => (ids.includes(n.id) ? { ...n, read: true } : n))))
          .catch(() => undefined); // they'll simply show as unread again next time
      }
    }
    setOpen(!open);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unread.length ? `Notifications, ${unread.length} new` : "Notifications"}
        className="relative rounded-full p-2 text-navy-700 hover:bg-brand-50"
      >
        <Bell className="h-5 w-5" aria-hidden />
        {unread.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="animate-fade-up fixed inset-x-4 top-16 z-30 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-brand-100 px-4 py-3">
            <p className="font-semibold text-navy-900">Notifications</p>
            {me && !me.notificationsEnabled && (
              <Link href="/settings" onClick={() => setOpen(false)} className="text-xs text-brand-600 hover:underline">
                Alerts are off · Settings
              </Link>
            )}
          </div>
          {error && !data ? (
            <p className="px-4 py-8 text-center text-sm text-muted">{error.message}</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-brand-50 overflow-y-auto">
              {items.map((n) => {
                const { icon: Icon, tone } = ICON[n.kind] ?? FALLBACK;
                const isNew = fresh.includes(n.id);
                return (
                  <li key={n.id}>
                    <Link href={n.href || "/dashboard"} onClick={() => setOpen(false)} className={`flex gap-3 px-4 py-3 hover:bg-brand-50 ${isNew ? "bg-brand-50/60" : ""}`}>
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                        <Icon className="h-4.5 w-4.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                          {n.title}
                          {isNew && <span className="h-2 w-2 shrink-0 rounded-full bg-red-600" aria-label="new" />}
                        </span>
                        <span className="mt-0.5 block text-sm text-muted">{n.body}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
