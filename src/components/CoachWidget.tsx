"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Sparkles, X } from "lucide-react";
import { ChatPanel } from "./ChatPanel";

/** The "AI Coach Chat" card: a context nudge plus an entry box that opens /coach on send. */
function CoachCard({ nudge, onClose }: { nudge: string; onClose?: () => void }) {
  return (
    <div className="rounded-2xl bg-navy-700 p-3 shadow-lg">
      <div className="flex items-center justify-between px-2 pb-2">
        <p className="flex items-center gap-2 font-medium text-white">
          <MessageCircle className="h-4 w-4" aria-hidden /> AI Coach Chat
        </p>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close chat" className="rounded-full p-1 text-white/80 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="rounded-xl bg-white p-3">
        <div className="mb-3 rounded-lg bg-brand-50 p-2.5 text-sm text-navy-900">{nudge}</div>
        <ChatPanel compact vent />
      </div>
    </div>
  );
}

/**
 * Desktop (lg+): the card sits in the page's side column.
 * Mobile/tablet: a floating chat button that opens the same card as a popup (client request).
 */
const HINT = "Not sure what your forecast means? Ask your AI Coach for help.";

export function CoachWidget({ nudge }: { nudge: string }) {
  const [open, setOpen] = useState(false);
  /** Mobile speech bubble shown when the user arrives, so first-time users notice the chat button. */
  const [hint, setHint] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  // bottom-24 clears the mobile bottom nav; md+ has no bottom nav.
  const floating = (
    <div ref={ref} className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-3 md:bottom-8 md:right-8 lg:hidden">
      {open && (
        <div role="dialog" aria-label="AI Coach Chat" className="animate-fade-up w-[calc(100vw-2rem)] max-w-sm">
          <CoachCard nudge={nudge} onClose={() => setOpen(false)} />
        </div>
      )}
      {!open && hint && (
        <div role="status" className="animate-fade-up relative mr-1 flex max-w-60 items-start gap-2 rounded-2xl bg-white px-4 py-3 text-sm text-navy-900 shadow-lg shadow-navy-900/15 ring-1 ring-brand-100">
          <button type="button" onClick={() => setOpen(true)} className="text-left">
            {HINT}
          </button>
          <button type="button" onClick={() => setHint(false)} aria-label="Dismiss" className="-mr-1 -mt-0.5 shrink-0 rounded-full p-0.5 text-muted hover:bg-brand-50">
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
          {/* tail pointing at the chat button */}
          <span className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 bg-white ring-1 ring-brand-100 [clip-path:polygon(100%_0,100%_100%,0_100%)]" aria-hidden />
        </div>
      )}
      <button
        type="button"
        onClick={() => {
          setHint(false);
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-label={open ? "Close AI Coach chat" : "Open AI Coach chat"}
        className="relative flex h-14 w-14 items-center justify-center rounded-full bg-navy-800 text-white shadow-lg shadow-navy-900/30 transition hover:bg-navy-900"
      >
        {open ? <X className="h-6 w-6" aria-hidden /> : <MessageCircle className="h-6 w-6" aria-hidden />}
        {!open && <span className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-red-600 ring-2 ring-white" aria-hidden />}
      </button>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-sm text-muted">
          <Sparkles className="h-4 w-4 shrink-0 text-brand-600" aria-hidden /> {HINT}
        </p>
        <CoachCard nudge={nudge} />
      </aside>

      {/* Portaled to <body>: the page's fade-in animation (transform) would otherwise pin "fixed" to the page, not the screen. */}
      {typeof document !== "undefined" && createPortal(floating, document.body)}
    </>
  );
}
