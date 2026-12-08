"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/* ---------- 7-day trend line (Module 7.7 FE-3) ---------- */

interface Point {
  label: string;
  value: number | null;
}

function smoothPath(pts: { x: number; y: number }[]) {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const c = pts[i];
    const mx = (p.x + c.x) / 2;
    d += ` C ${mx} ${p.y}, ${mx} ${c.y}, ${c.x} ${c.y}`;
  }
  return d;
}

/**
 * The SVG stretches to fill its box (lines use non-scaling strokes); dots and labels are
 * HTML positioned by percentage, so text stays readable at every screen width.
 */
export function TrendChart({
  data,
  color = "#2458d8",
  pointColor,
  label,
}: {
  data: Point[];
  color?: string;
  /** Optional per-point color, e.g. by level (High blue / Medium grey / Low red). */
  pointColor?: (value: number) => string;
  label: string;
}) {
  const n = data.length;
  const xPct = (i: number) => (n === 1 ? 50 : 4 + (i / (n - 1)) * 92);
  const pts = data.flatMap((d, i) => (d.value === null ? [] : [{ x: xPct(i), y: 100 - d.value, v: d.value, label: d.label }]));
  const line = smoothPath(pts);
  const area = pts.length > 1 ? `${line} L ${pts[pts.length - 1].x} 100 L ${pts[0].x} 100 Z` : "";
  const id = `grad-${label.replace(/\W/g, "")}`;

  return (
    <div role="img" aria-label={label} className="flex gap-2">
      <div className="flex h-48 flex-col justify-between py-0 text-right text-xs text-muted sm:h-56" aria-hidden>
        <span className="-translate-y-1/2">100</span>
        <span>50</span>
        <span className="translate-y-1/2">0</span>
      </div>
      <div className="flex-1">
        <div className="relative h-48 sm:h-56">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 50, 100].map((t) => (
              <line key={t} x1="0" x2="100" y1={t} y2={t} stroke="#e3ebfa" vectorEffect="non-scaling-stroke" />
            ))}
            {area && <path d={area} fill={`url(#${id})`} />}
            {line && <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          </svg>
          {pts.map((p, i) => (
            <span
              key={p.label}
              title={`${p.label}: ${p.v}/100`}
              className="animate-pop absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] bg-white shadow-sm transition-transform hover:scale-125"
              style={{ left: `${p.x}%`, top: `${p.y}%`, borderColor: pointColor?.(p.v) ?? color, animationDelay: `${300 + i * 90}ms` }}
            />
          ))}
        </div>
        <div className="relative mt-2 h-5 text-xs sm:text-sm">
          {data.map((d, i) => (
            <span
              key={d.label + i}
              className={`absolute -translate-x-1/2 ${d.value === null ? "text-slate-400" : "text-navy-700"}`}
              style={{ left: `${xPct(i)}%` }}
              title={d.value === null ? "No check-in" : undefined}
            >
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Counts from 0 up to `value` (ease-out, ~1.1s) the first time `ref` scrolls into view.
 * Jumps straight to the value when the user prefers reduced motion. Shared by Gauge and Ring.
 */
function useCountUpOnView<T extends HTMLElement>(value: number) {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(value);
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 1100);
          setShown(Math.round(value * (1 - (1 - t) ** 3))); // ease-out
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return [ref, shown] as const;
}

/* ---------- Semicircle gauge (Consistency / Resistency) ---------- */

export function Gauge({ value, from, to }: { value: number; from: string; to: string }) {
  const r = 80;
  const len = Math.PI * r;
  const gradId = useId();
  const [ref, shown] = useCountUpOnView<HTMLDivElement>(value);
  return (
    <div ref={ref} className="relative mx-auto w-full max-w-55">
      <svg viewBox="0 0 200 110" className="w-full" aria-hidden>
        <defs>
          <linearGradient id={gradId}>
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="#e8eef9" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${(shown / 100) * len} ${len}`}
        />
      </svg>
      <p className="absolute inset-x-0 bottom-0 text-center text-3xl font-bold text-navy-900" aria-label={`${value} out of 100`}>
        {shown} <span className="text-xl text-muted">/ 100</span>
      </p>
    </div>
  );
}

/* ---------- Percentage ring (Forecast overview) ---------- */

/**
 * Ring colored by level (gradient `from` → `to`, same as the level cards), with a level badge.
 * Fills and counts up when it scrolls into view.
 */
export function Ring({
  value,
  icon,
  label,
  level,
  from,
  to,
  onColor = "#ffffff",
}: {
  value: number;
  icon: ReactNode;
  label: string;
  level: string;
  from: string;
  to: string;
  /** Badge text color: white on dark levels, navy on the light Medium color. */
  onColor?: string;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const gradId = useId();
  const [ref, shown] = useCountUpOnView<HTMLDivElement>(value);

  return (
    <div ref={ref} className="flex flex-col items-center gap-2 text-center">
      <div className="relative h-28 w-28 sm:h-32 sm:w-32">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={from} />
              <stop offset="100%" stopColor={to} />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r={r} fill="none" stroke="#e3ebfa" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(shown / 100) * c} ${c}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-navy-700">
          {icon}
          <span className="text-2xl font-bold text-navy-900" aria-label={`${value}%`}>
            {shown}%
          </span>
        </div>
      </div>
      {/* Fixed two-line height so the level badges line up even when some labels wrap. */}
      <span className="flex min-h-10 items-center justify-center text-sm leading-5 font-medium text-navy-800">{label}</span>
      <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: `linear-gradient(135deg, ${from}, ${to})`, color: onColor }}>
        {level}
      </span>
    </div>
  );
}
