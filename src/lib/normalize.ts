/**
 * Turns the backend's dashboard / forecast JSON into the view models in `@/types`.
 *
 * Those endpoints are documented as free-form objects, so every reader here is tolerant:
 * a missing or oddly shaped field becomes null / "" / [] instead of crashing a page.
 * Input is expected to be camelCased already (see `camelize` in api.ts).
 */
import type {
  DailyLog,
  Dashboard,
  Forecast,
  Friction,
  Intervention,
  Level,
  LevelResult,
  RiskLevel,
  TimeOfDayBucket,
  TrendPoint,
  WeeklyReport,
} from "@/types";

type Obj = Record<string, unknown>;

export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

export function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return null;
}

/** First defined value among `keys` of an object. */
function pick(o: unknown, ...keys: string[]): unknown {
  if (!isObj(o)) return undefined;
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
}

const humanize = (s: string) => {
  const t = s.replace(/[_-]+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
};

/** Best-effort readable text from a string or a small object ({text|message|label|...}). */
export function text(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (isObj(v)) {
    for (const k of ["text", "message", "description", "label", "title", "name"]) {
      if (typeof v[k] === "string" && (v[k] as string).trim()) return (v[k] as string).trim();
    }
    if (typeof v.feature === "string") return humanize(v.feature);
  }
  return "";
}

export function textList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(text).filter(Boolean);
  if (isObj(v)) return Object.values(v).map(text).filter(Boolean);
  return [];
}

/** Score on a 0-100 scale. A non-integer between 0 and 1 is read as a fraction. */
export function score(v: unknown): number | null {
  const raw = isObj(v) ? num(pick(v, "pct", "score", "value", "percent")) : num(v);
  if (raw === null) return null;
  const scaled = raw > 0 && raw < 1 && !Number.isInteger(raw) ? raw * 100 : raw;
  return Math.round(Math.min(100, Math.max(0, scaled)));
}

export function toLevelName(v: unknown): Level | null {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  return s === "low" ? "Low" : s === "medium" ? "Medium" : s === "high" ? "High" : null;
}

/** Score bands from the training doc: 0-40 Low, 41-70 Medium, 71-100 High. */
export const levelForScore = (s: number): Level => (s <= 40 ? "Low" : s <= 70 ? "Medium" : "High");
const MID: Record<Level, number> = { Low: 20, Medium: 55, High: 85 };

export function levelResult(v: unknown): LevelResult | null {
  const level = toLevelName(isObj(v) ? pick(v, "level", "label", "class", "prediction") : v);
  const pct = isObj(v) ? score(pick(v, "pct", "percent", "score", "value")) : null;
  if (!level && pct === null) return null;
  const lvl = level ?? levelForScore(pct as number);

  let probs: LevelResult["probs"] = null;
  const rawProbs = isObj(v) ? v.probs ?? v.probabilities : null;
  if (isObj(rawProbs)) {
    const p: Partial<Record<Level, number>> = {};
    for (const [k, val] of Object.entries(rawProbs)) {
      const name = toLevelName(k);
      const n = num(val);
      if (name && n !== null) p[name] = n <= 1 ? n * 100 : n;
    }
    if (Object.keys(p).length) probs = p;
  }
  return { level: lvl, pct: pct ?? MID[lvl], probs };
}

const FRICTIONS: Friction[] = ["Fatigue", "Distraction", "Low Motivation", "Cognitive Overload"];

export function toFriction(v: unknown): Friction | null {
  const raw = text(isObj(v) ? pick(v, "label", "name", "class") : v);
  if (!raw) return null;
  const key = raw.toLowerCase().replace(/[_-]+/g, " ");
  return FRICTIONS.find((f) => f.toLowerCase() === key) ?? null;
}

function friction(v: unknown): Dashboard["friction"] {
  const label = toFriction(v);
  if (!label) return null;
  const c = isObj(v) ? num(v.confidence) : null;
  return { label, confidence: c === null ? 0 : Math.round(c <= 1 ? c * 100 : c) };
}

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const weekday = (key: string) => {
  const d = new Date(`${key}T12:00:00`);
  return Number.isNaN(d.getTime()) ? key : d.toLocaleDateString("en-US", { weekday: "short" });
};

export function normalizeLog(v: unknown): DailyLog | null {
  if (!isObj(v)) return null;
  const logDate = text(pick(v, "logDate", "date"));
  if (!logDate) return null;
  return {
    logDate,
    sleepHours: num(v.sleepHours) ?? 0,
    stress: text(v.stress) as DailyLog["stress"],
    workload: text(v.workload) as DailyLog["workload"],
    mood: text(v.mood) as DailyLog["mood"],
    progress: text(v.progress) as DailyLog["progress"],
    timeBucket: text(v.timeBucket) as DailyLog["timeBucket"],
    createdAt: text(v.createdAt),
    updatedAt: text(v.updatedAt),
    ...(isObj(v.outcome) && { outcome: v.outcome as unknown as DailyLog["outcome"] }),
  };
}

/** 7 day slots ending today; days without a check-in stay null so the chart shows a gap. */
function trend(v: unknown, today = new Date()): TrendPoint[] {
  const rawPoints = Array.isArray(pick(v, "points", "data")) ? (pick(v, "points", "data") as unknown[]) : [];
  const points = rawPoints.filter(isObj).map((p) => ({
    date: text(pick(p, "date", "logDate")),
    productivity: score(pick(p, "productivity", "productivityPct", "productivityScore")),
    focus: score(pick(p, "focus", "focusPct", "focusScore")),
  }));
  const window = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return dayKey(d);
  });
  const byDate = new Map(points.map((p) => [p.date, p]));
  if (points.length && points.every((p) => window.includes(p.date))) {
    return window.map((date) => ({
      date,
      label: weekday(date),
      productivity: byDate.get(date)?.productivity ?? null,
      focus: byDate.get(date)?.focus ?? null,
    }));
  }
  return points.slice(-7).map((p) => ({ ...p, label: p.date ? weekday(p.date) : "" }));
}

function timeOfDay(v: unknown): TimeOfDayBucket[] {
  const raw = pick(v, "buckets", "data");
  const rows: TimeOfDayBucket[] = [];
  if (Array.isArray(raw)) {
    for (const b of raw) {
      if (!isObj(b)) continue;
      const bucket = text(pick(b, "bucket", "name", "label", "timeBucket"));
      if (!bucket) continue;
      // backend: avg_productivity is null (and enough = false) while a bucket has too few check-ins
      const avg = score(pick(b, "avgProductivity", "avg", "avgPct", "average", "score", "pct", "value", "productivity"));
      rows.push({
        bucket,
        avg: avg ?? 0,
        count: num(pick(b, "count", "n", "logs")) ?? 0,
        enough: typeof b.enough === "boolean" ? b.enough : avg !== null,
      });
    }
  } else if (isObj(raw)) {
    for (const [bucket, val] of Object.entries(raw)) {
      const avg = score(val);
      rows.push({ bucket, avg: avg ?? 0, count: 1, enough: avg !== null });
    }
  }
  return rows;
}

function intervention(v: unknown): Intervention | null {
  if (!isObj(v)) return null;
  const title = text(v.title);
  const message = text(v.message);
  if (!title && !message) return null;
  return { id: text(v.id), title, message, ventMode: v.ventMode === true, actedOn: typeof v.actedOn === "boolean" ? v.actedOn : null };
}

/** backend: { available, message, items: [{ x, y, r, text }] }; while locked, show its message instead. */
function patternInsights(v: unknown): string[] {
  if (Array.isArray(v)) return textList(v);
  if (!isObj(v)) return [];
  const list = Array.isArray(v.items) ? v.items : Array.isArray(v.insights) ? v.insights : null;
  if (list) {
    const items = textList(list);
    if (items.length) return items;
  }
  const msg = text(v.message);
  return msg ? [msg] : [];
}

/** Productivity explanation: { top_driver: {feature, text} | null, top_affector, ranked, message }. */
function drivers(explanations: unknown) {
  const e = isObj(explanations) ? explanations : {};
  const p = isObj(e.productivity) ? e.productivity : e;
  return {
    topDriver: text(pick(p, "topDriver")),
    topAffector: text(pick(p, "topAffector")),
    explanationMessage: typeof p.message === "string" ? p.message.trim() : "",
  };
}

function risk(v: unknown): RiskLevel | null {
  return toLevelName(v);
}

export function normalizeDashboard(raw: unknown): Dashboard {
  const root = isObj(raw) ? raw : {};
  const analysis = isObj(root.analysis) ? root.analysis : {};
  const proc = isObj(analysis.procrastination) ? analysis.procrastination : {};
  const tod = isObj(root.timeOfDay) ? root.timeOfDay : {};
  const trendRaw = root.trend7d ?? root.trend;
  const patterns = root.patterns;
  const { topDriver, topAffector, explanationMessage } = drivers(analysis.explanations);

  const warnings = textList(analysis.warnings);
  const trendPoints = trend(trendRaw);
  const buckets = timeOfDay(tod);

  return {
    date: text(root.date),
    consistency: score(root.consistency) ?? 0,
    resistency: score(root.resistency),
    hasLogToday: root.hasLogToday === true,
    noLogMessage: text(root.noLogMessage),
    totalLogs: num(root.totalLogs) ?? 0,
    lastLog: normalizeLog(root.lastLog),
    status: text(analysis.status),
    message: text(analysis.message),
    productivity: levelResult(analysis.productivity),
    focus: levelResult(analysis.focus),
    friction: friction(analysis.friction),
    topDriver,
    topAffector,
    explanationMessage,
    procrastinationRisk: risk(proc.risk),
    procrastinationBanner: text(proc.banner),
    warnings,
    intervention: intervention(analysis.intervention),
    suggestion: text(analysis.suggestion),
    trend: trendPoints,
    trendAvailable: isObj(trendRaw) ? trendRaw.available !== false && trendPoints.length > 0 : false,
    trendMessage: isObj(trendRaw) ? text(trendRaw.message) : "",
    timeOfDay: buckets,
    timeOfDayAvailable: tod.available === undefined ? buckets.length > 0 : tod.available === true,
    timeOfDayMessage: text(tod.message),
    bestBucket: text(pick(tod, "bestBucket")),
    insights: patternInsights(patterns).slice(0, 4),
  };
}

export function normalizeForecast(raw: unknown): Forecast {
  const root = isObj(raw) ? raw : {};
  const productivity = levelResult(root.productivity);
  const focus = levelResult(root.focus);
  const { topDriver, topAffector, explanationMessage } = drivers(root.explanations);
  return {
    available: root.available === undefined ? !!(productivity || focus) : root.available === true,
    message: text(root.message),
    date: text(root.date),
    productivity,
    focus,
    friction: toFriction(root.friction),
    consistency: score(root.consistency),
    resistency: score(root.resistency),
    warnings: textList(root.warnings),
    procrastinationRisk: risk(root.procrastinationRisk),
    topDriver,
    topAffector,
    explanationMessage,
  };
}

/** backend: { week_start, week_end, checkins, available, message, avg_productivity{pct,level}, avg_focus, best_day{date,label}, most_frequent_friction, consistency_change } */
export function normalizeWeeklyReport(raw: unknown): WeeklyReport {
  const root = isObj(raw) ? raw : {};
  const avg = (v: unknown) => {
    const r = levelResult(v);
    return r ? { pct: r.pct, level: r.level } : null;
  };
  const best = isObj(root.bestDay) ? root.bestDay : null;
  const bestDate = best ? text(best.date) : "";
  const avgProductivity = avg(root.avgProductivity);
  return {
    weekStart: text(root.weekStart),
    weekEnd: text(root.weekEnd),
    checkins: num(root.checkins) ?? 0,
    available: root.available === undefined ? !!avgProductivity : root.available === true,
    message: text(root.message),
    avgProductivity,
    avgFocus: avg(root.avgFocus),
    bestDay: bestDate ? { date: bestDate, label: text(best!.label) || weekday(bestDate) } : null,
    mostFrequentFriction: toFriction(root.mostFrequentFriction),
    consistencyChange: num(root.consistencyChange) ?? 0,
  };
}
