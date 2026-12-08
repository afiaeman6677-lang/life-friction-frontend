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

const CARD_STYLE: Record<Level, { bg: string; text: string; soft: string; chip: string }> = {
  // High is the original navy → blue card; Low mirrors it in red (dark → bright).
  High: { bg: "bg-linear-to-br from-navy-700 to-brand-600 shadow-navy-800/20", text: "text-white", soft: "text-white/85", chip: "bg-white/20" },
  Medium: { bg: "bg-linear-to-br from-medium-deep to-medium shadow-medium-deep/30", text: "text-navy-900", soft: "text-navy-900/75", chip: "bg-navy-900/10" },
  Low: { bg: "bg-linear-to-br from-red-900 to-red-600 shadow-red-900/20", text: "text-white", soft: "text-white/85", chip: "bg-white/20" },
};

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
  const s = CARD_STYLE[level];
  return (
    <Tag
      {...(clickable ? { type: "button" as const, onClick, "aria-pressed": selected } : {})}
      style={delay !== undefined ? { animationDelay: `${delay}ms` } : undefined}
      className={`group relative w-full overflow-hidden rounded-2xl p-6 text-center shadow-lg transition duration-300 hover:shadow-xl ${delay !== undefined ? "animate-pop" : ""} ${s.bg} ${s.text} ${
        clickable
          ? selected
            ? "ring-4 ring-navy-900 ring-offset-2 ring-offset-canvas"
            : "opacity-85 hover:-translate-y-0.5 hover:opacity-100"
          : ""
      }`}
    >
      {/* Glass gloss: a soft highlight across the top and a light sweep on hover. */}
      <span className="shine pointer-events-none absolute inset-0 rounded-2xl bg-linear-to-b from-white/25 via-white/5 to-transparent" aria-hidden />
      {clickable && (
        <span className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${s.chip}`}>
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
      <p className={`text-lg font-medium ${s.soft} ${clickable ? "mt-5" : ""}`}>{title}</p>
      <p className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{level}</p>
      {score !== undefined && <p className={`mt-1 text-sm ${s.soft}`}>{score}/100</p>}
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
