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

/** PATCH /api/auth/me response (UserOut): the account without the routing hint. */
export interface User {
  id: string;
  email: string;
  fullName: string;
  timezone: string;
  language: string;
  notificationsEnabled: boolean;
  retrainingConsent: boolean;
  isVerified: boolean;
  onboarded: boolean;
}

/** GET /api/auth/me (MeOut): the account plus where to go after login. */
export interface Me extends User {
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
  /** False while this bucket has too few check-ins for an average (avg is then 0). */
  enough: boolean;
}

export interface Intervention {
  /** The log date (YYYY-MM-DD): the id for POST /api/interventions/{id}/acted. */
  id: string;
  title: string;
  message: string;
  ventMode: boolean;
  /** null = not answered yet. */
  actedOn: boolean | null;
}

export type RiskLevel = "Low" | "Medium" | "High";

export interface Dashboard {
  /** The student's local "today" (YYYY-MM-DD). */
  date: string;
  consistency: number;
  resistency: number | null;
  hasLogToday: boolean;
  /** Shown when there is no check-in today. */
  noLogMessage: string;
  totalLogs: number;
  lastLog: DailyLog | null;
  /** Backend status/message when predictions can't be made yet (e.g. not enough data). */
  status: string;
  message: string;
  productivity: LevelResult | null;
  focus: LevelResult | null;
  friction: { label: Friction; confidence: number } | null;
  topDriver: string;
  topAffector: string;
  /** Shown when no single factor stood out (no driver and no affector). */
  explanationMessage: string;
  procrastinationRisk: RiskLevel | null;
  procrastinationBanner: string;
  warnings: string[];
  intervention: Intervention | null;
  suggestion: string;
  trend: TrendPoint[];
  trendAvailable: boolean;
  trendMessage: string;
  timeOfDay: TimeOfDayBucket[];
  timeOfDayAvailable: boolean;
  timeOfDayMessage: string;
  bestBucket: string;
  insights: string[];
}

export interface Forecast {
  available: boolean;
  message: string;
  /** The day being forecast (tomorrow, YYYY-MM-DD). */
  date: string;
  productivity: LevelResult | null;
  focus: LevelResult | null;
  friction: Friction | null;
  consistency: number | null;
  resistency: number | null;
  warnings: string[];
  procrastinationRisk: RiskLevel | null;
  topDriver: string;
  topAffector: string;
  explanationMessage: string;
}

/** GET /api/reports/weekly (FR-23). The averages are null while `available` is false. */
export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  checkins: number;
  available: boolean;
  message: string;
  avgProductivity: { pct: number; level: Level } | null;
  avgFocus: { pct: number; level: Level } | null;
  bestDay: { date: string; label: string } | null;
  mostFrequentFriction: Friction | null;
  /** Points gained or lost on the Consistency Score this week. */
  consistencyChange: number;
}

/** GET /api/scores/consistency: one point per day. */
export interface ConsistencyPoint {
  date: string;
  score: number;
}
