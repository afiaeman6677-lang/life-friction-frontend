import { LineChart, MousePointerClick } from "lucide-react";
import type { Level } from "@/types";

/** One color per level for legend dots and fills (Medium = client color #ADD9E6). */
export const LEVEL_COLOR: Record<Level, string> = {
  High: "#2458d8", // brand-600
  Medium: "#add9e6", // --color-medium
  Low: "#dc2626", // red-600
};

/** Thin strokes on white (graph line and points). Medium is a deeper shade, since #ADD9E6 is too faint as a 2px line. */
export const LEVEL_STROKE: Record<Level, string> = {
  High: "#2458d8",
  Medium: "#5fa9c4",
  Low: "#dc2626",
};

/** Gradient stops matching CARD_BG, for SVG/inline use (e.g. the forecast rings). */
export const LEVEL_GRADIENT: Record<Level, [string, string]> = {
  High: ["#1e3a5f", "#2458d8"], // navy-700 → brand-600
  Medium: ["#7ec0d6", "#add9e6"], // medium-deep → medium
  Low: ["#7f1d1d", "#dc2626"], // red-900 → red-600
};

/** Text on top of a level color: white on the dark High/Low colors, navy on the light Medium color. */
export const LEVEL_ON_COLOR: Record<Level, string> = { High: "#ffffff", Medium: "#0f2440", Low: "#ffffff" };

/**
 * White card for a level (client asked for fewer colors): the level color is only an accent,
 * a dot next to the level and a thin score bar. Clickable cards get a blue outline when selected.
 */
export function LevelCard({
  title,
  level,
  score,
  selected,
  onClick,
  delay,
}: {
  title: string;
  level: Level;
  score?: number;
  /** Only for clickable cards: this card's data is shown in the graph. */
  selected?: boolean;
  onClick?: () => void;
  /** Staggered entrance (ms). */
  delay?: number;
}) {
  const clickable = !!onClick;
  const Tag = clickable ? "button" : "div";
  return (
    <Tag
      {...(clickable ? { type: "button" as const, onClick, "aria-pressed": selected } : {})}
      style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
      className={`relative w-full rounded-2xl border p-6 text-center shadow-sm shadow-brand-900/5 transition duration-300 ${delay !== undefined ? "animate-pop" : ""} ${
        clickable
          ? selected
            ? "border-brand-300 bg-brand-100 ring-4 ring-brand-50"
            : "border-brand-100 bg-white hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
          : "border-brand-100 bg-white"
      }`}
    >
      {clickable && (
        <span
          className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
            selected ? "bg-white text-brand-700" : "bg-canvas text-muted"
          }`}
        >
          {selected ? (
            <>
              <LineChart className="h-3.5 w-3.5" aria-hidden /> Showing on graph
            </>
          ) : (
            <>
              <MousePointerClick className="h-3.5 w-3.5" aria-hidden /> Tap to view graph
            </>
          )}
        </span>
      )}
      <p className={`text-base font-medium text-muted ${clickable ? "mt-6" : ""}`}>{title}</p>
      <p className="mt-1 inline-flex items-center gap-2.5 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
        <span className="h-3 w-3 rounded-full ring-1 ring-black/5" style={{ background: LEVEL_STROKE[level] }} aria-hidden />
        {level}
      </p>
      {score !== undefined && (
        <div className="mx-auto mt-3 max-w-56">
          <div className={`h-1.5 overflow-hidden rounded-full ${selected ? "bg-white" : "bg-brand-50"}`} aria-hidden>
            <div className="animate-grow h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, score))}%`, background: LEVEL_STROKE[level] }} />
          </div>
          <p className="mt-1.5 text-sm text-muted">{score}/100</p>
        </div>
      )}
    </Tag>
  );
}

export function LevelLegend() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
      {(Object.keys(LEVEL_COLOR) as Level[]).map((l) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full ring-1 ring-black/5" style={{ background: LEVEL_COLOR[l] }} aria-hidden />
          {l}
        </span>
      ))}
    </div>
  );
}

/** Thin score bar (0-100), used by the Habits page. */
export function ScoreBar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-brand-50" role="img" aria-label={`${label}: ${value} out of 100`}>
      <div className="animate-grow h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
    </div>
  );
}
