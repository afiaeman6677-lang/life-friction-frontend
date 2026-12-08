export type Level = "Low" | "Medium" | "High";

export type Friction = "Fatigue" | "Distraction" | "Low Motivation" | "Cognitive Overload";

export type Stress = "Low" | "Medium" | "High";
export type Workload = "Light" | "Moderate" | "Heavy";
export type Mood = "Good" | "Neutral" | "Low";
export type Progress = "Nothing started" | "Partially done" | "Most tasks done";
export type TimeBucket = "Morning" | "Afternoon" | "Night";

/* ------------------------------------------------------------------ */
/* Everything below mirrors the backend (camelCase; api.ts converts). */
/* ------------------------------------------------------------------ */

/** GET /api/auth/me */
export interface Me {
  id: string;
  email: string;
  fullName: string;
  timezone: string;
  language: string;
  notificationsEnabled: boolean;
  retrainingConsent: boolean;
  isVerified: boolean;
  onboarded: boolean;
  next: "onboarding" | "check_in" | "dashboard" | string;
}

/** PATCH /api/auth/me */
export interface UserUpdate {
  fullName?: string;
  timezone?: string;
  language?: "en";
  notificationsEnabled?: boolean;
  retrainingConsent?: boolean;
}

/** Module 7.1: onboarding profile (PUT /api/profile). */
export interface Profile {
  behaviorTypes: string[];
  frictionFactors: string[];
  otherFactor: string | null;
  goals: string[];
  commitmentAccepted: boolean;
  completedAt?: string | null;
}

/** Module 7.2: the 5-second daily log. */
export interface DailyLogInput {
  sleepHours: number;
  stress: Stress;
  workload: Workload;
  mood: Mood;
  progress: Progress;
  /** Optional: the student's own rating of yesterday (ground-truth labels for retraining the models). */
  yesterday?: YesterdayRating;
}

/** "What got in your way?" answers: the four friction types plus "None" (nothing really). */
export type FrictionOutcome = Friction | "None";

export interface YesterdayRating {
  productivity?: Level;
  focus?: Level;
  friction?: FrictionOutcome;
}

export interface Outcome extends YesterdayRating {
  recordedAt: string;
}

/** GET /api/logs/outcome-prompt: logDate is null when yesterday has no check-in (hide the question). */
export interface OutcomePrompt {
  logDate: string | null;
  outcome: Outcome | null;
}

export interface DailyLog extends Omit<DailyLogInput, "yesterday"> {
  logDate: string; // YYYY-MM-DD
  timeBucket: TimeBucket;
  createdAt: string;
  updatedAt: string;
  outcome?: Outcome | null;
}

export type HabitKind = "positive" | "negative";
export type HabitStatus = "done" | "resisted" | "fell";

export interface Habit {
  id: string;
  name: string;
  kind: HabitKind;
  description: string;
  icon: string;
  todayStatus: HabitStatus | null;
  todaySource: string | null;
  statement: string;
}

export interface HabitsData {
  positive: Habit[];
  negative: Habit[];
  resistency: number | null;
  aiInsight: string;
  maxPerKind: number;
}

export interface CatalogueHabit {
  id: string;
  name: string;
  kind: HabitKind;
  description: string;
  icon: string;
  tracked: boolean;
}

export type ChatMode = "vent" | "coach";

export interface ChatMessage {
  id: string;
  sender: "user" | "coach";
  mode: ChatMode;
  text: string;
  sentAt: string;
}

export interface CoachReply {
  userMessage: ChatMessage;
  reply: ChatMessage;
  emotion: string;
  crisis: boolean;
  disclaimer: string;
  helpline: string | null;
}

export type NotificationKind = "reminder" | "alert" | "intervention" | "milestone" | "report";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  read: boolean;
}

/* ------------------------------------------------------------------ */
/* Dashboard / forecast: normalised view models (see normalize.ts).    */
/* The API sends loosely-typed JSON for these, so they are coerced     */
/* into the exact shapes the pages need.                               */
/* ------------------------------------------------------------------ */

export interface LevelResult {
  level: Level;
  /** 0-100, derived by the backend from the class probabilities (FR-16). */
  pct: number;
  probs: Partial<Record<Level, number>> | null;
}

export interface TrendPoint {
  date: string;
  label: string;
  productivity: number | null;
  focus: number | null;
}

export interface TimeOfDayBucket {
  bucket: string;
  avg: number;
  count: number;
}

export interface Intervention {
  id: string;
  title: string;
  message: string;
  ventMode: boolean;
}

export interface Dashboard {
  consistency: number;
  resistency: number | null;
  hasLogToday: boolean;
  lastLog: DailyLog | null;
  /** Backend status/message when predictions can't be made yet (e.g. not enough data). */
  status: string;
  message: string;
  productivity: LevelResult | null;
  focus: LevelResult | null;
  friction: { label: Friction; confidence: number } | null;
  topDriver: string;
  topAffector: string;
  procrastinationBanner: string;
  warnings: string[];
  intervention: Intervention | null;
  suggestion: string;
  trend: TrendPoint[];
  trendAvailable: boolean;
  timeOfDay: TimeOfDayBucket[];
  bestBucket: string;
  insights: string[];
}

export interface Forecast {
  available: boolean;
  message: string;
  productivity: LevelResult | null;
  focus: LevelResult | null;
  consistency: number | null;
  resistency: number | null;
  warnings: string[];
  topDriver: string;
  topAffector: string;
}
