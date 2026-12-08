/**
 * Typed client for the LifeFriction FastAPI backend.
 *
 * - Every call sends `Authorization: Bearer <Firebase ID token>` and `X-Timezone`.
 * - A 401 is retried once with a freshly minted token; if it still fails the session is ended.
 * - The backend speaks snake_case: it is converted to camelCase here and ONLY here
 *   (responses via `camelize`, request bodies via `snakeKeys`).
 * - Failures always surface as `ApiError` whose `message` is safe to show to the user.
 */
import type {
  AppNotification,
  CatalogueHabit,
  ChatMessage,
  ConsistencyPoint,
  ChatMode,
  CoachReply,
  DailyLog,
  DailyLogInput,
  Dashboard,
  Forecast,
  HabitKind,
  HabitStatus,
  HabitsData,
  Me,
  OutcomePrompt,
  Profile,
  User,
  UserUpdate,
  WeeklyReport,
} from "@/types";
import { firebaseAuth } from "./firebase";
import { MSG } from "./messages";
import { normalizeDashboard, normalizeForecast, normalizeWeeklyReport } from "./normalize";
import { endSession } from "./session";

const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");

/** The hosted backend sleeps when idle and can take about a minute to wake (API-INTEGRATION.md asks for ~90 s). */
const TIMEOUT_MS = 90_000;

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 0,
    public requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/* ---------------- case conversion ---------------- */

const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

function mapKeys(v: unknown, fn: (k: string) => string): unknown {
  if (Array.isArray(v)) return v.map((x) => mapKeys(x, fn));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, val]) => [fn(k), mapKeys(val, fn)]));
  return v;
}

export const camelize = <T = unknown>(v: unknown) => mapKeys(v, toCamel) as T;
export const snakeKeys = (v: unknown) => mapKeys(v, toSnake);

/* ---------------- transport ---------------- */

async function signedInUser() {
  let auth;
  try {
    auth = firebaseAuth();
  } catch {
    throw new ApiError("app/not-configured", MSG.notConfigured);
  }
  await auth.authStateReady(); // currentUser is null until Firebase restores the saved session
  if (!auth.currentUser) {
    endSession();
    throw new ApiError("unauthorized", MSG.sessionExpired, 401);
  }
  return auth.currentUser;
}

/** Pulls a user-facing message out of the backend's `{code, message, request_id}` (or FastAPI's 422) body. */
async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  let message = typeof b.message === "string" ? b.message : "";
  if (!message && Array.isArray(b.detail)) {
    message = b.detail
      .map((d: { msg?: string }) => d?.msg)
      .filter(Boolean)
      .join(" ");
  }
  if (!message && typeof b.detail === "string") message = b.detail;
  if (!message) message = res.status === 401 ? MSG.sessionExpired : res.status >= 500 ? MSG.server : "Something went wrong. Please try again.";
  const code = typeof b.code === "string" ? b.code : res.status === 401 ? "unauthorized" : `http_${res.status}`;
  return new ApiError(code, message, res.status, typeof b.request_id === "string" ? b.request_id : undefined);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const user = await signedInUser();
  const headers: Record<string, string> = { "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  for (let attempt = 0; attempt < 2; attempt++) {
    headers.Authorization = `Bearer ${await user.getIdToken(attempt === 1)}`;
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(snakeKeys(body)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ApiError("network", MSG.network);
    }
    if (res.status === 401 && attempt === 0) continue; // token may have just expired: retry once with a fresh one
    if (res.status === 401) endSession();
    if (!res.ok) throw await toApiError(res);
    if (res.status === 204) return undefined as T;
    return camelize<T>(await res.json());
  }
  throw new ApiError("unauthorized", MSG.sessionExpired, 401);
}

/** For the few endpoints that need no login (health, coach disclaimer). */
async function publicGet<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new ApiError("network", MSG.network);
  }
  if (!res.ok) throw await toApiError(res);
  return camelize<T>(await res.json());
}

const get = <T>(path: string) => request<T>("GET", path);
const send = <T>(method: string, path: string, body?: unknown) => request<T>(method, path, body ?? {});

/* ---------------- endpoints ---------------- */

// auth
export const getMe = () => get<Me>("/api/auth/me");
/** Returns the account WITHOUT `next`: merge it into the cached `me`, don't replace it (see `mergeMe` in query.ts). */
export const updateMe = (patch: UserUpdate) => send<User>("PATCH", "/api/auth/me", patch);
export const deleteAccountRequest = () => send<{ message: string }>("POST", "/api/auth/delete-account");

// profile (onboarding)
export const getProfile = () => get<Profile | null>("/api/profile");
export const putProfile = (p: Omit<Profile, "completedAt">) => send<Profile>("PUT", "/api/profile", p);

// daily log
export const getTodayLog = () => get<DailyLog | null>("/api/logs/today");
export const listLogs = (limit = 30) => get<DailyLog[]>(`/api/logs?limit=${limit}`);
/** Whether to ask "How did yesterday go?" in today's check-in, plus any earlier answer (prefill). */
export const getOutcomePrompt = () => get<OutcomePrompt>("/api/logs/outcome-prompt");
/** Saves today's check-in (overwrites a same-day log) and returns the refreshed dashboard. */
export const postDailyLog = async (log: DailyLogInput): Promise<Dashboard> =>
  normalizeDashboard(await send<unknown>("POST", "/api/logs/daily", log));

// dashboard / forecast
export const getDashboard = async (): Promise<Dashboard> => normalizeDashboard(await get<unknown>("/api/dashboard/current"));
export const getForecast = async (): Promise<Forecast> => normalizeForecast(await get<unknown>("/api/dashboard/forecast"));
/** FR-23. `weekStart` is a Monday (YYYY-MM-DD); omitted = the current week. */
export const getWeeklyReport = async (weekStart?: string): Promise<WeeklyReport> =>
  normalizeWeeklyReport(await get<unknown>(`/api/reports/weekly${weekStart ? `?week_start=${encodeURIComponent(weekStart)}` : ""}`));

// scores
/** Daily Consistency Score history, oldest first (1-365 days). */
export const getConsistencyHistory = (days = 30) => get<ConsistencyPoint[]>(`/api/scores/consistency?days=${days}`);
/** `null` = not enough data yet (never show it as 0). */
export const getResistency = () => get<{ resistency: number | null }>("/api/scores/resistency");

// habits
export const getHabits = () => get<HabitsData>("/api/habits");
export const getHabitCatalogue = () => get<CatalogueHabit[]>("/api/habits/catalogue");
export const addHabit = (habitId: string) => send<HabitsData>("POST", "/api/habits", { habitId });
/** The student's own habit (typed name). Counts toward the same 5-per-list limit. */
export const addCustomHabit = (name: string, kind: HabitKind) => send<HabitsData>("POST", "/api/habits", { name, kind });
export const removeHabit = (habitId: string) => request<HabitsData>("DELETE", `/api/habits/${encodeURIComponent(habitId)}`);
export const checkHabit = (habitId: string, status: HabitStatus | null) =>
  send<HabitsData>("PUT", `/api/habits/${encodeURIComponent(habitId)}/check`, { status });

// interventions
export const markInterventionActed = (logDate: string, actedOn: boolean) =>
  send<void>("POST", `/api/interventions/${encodeURIComponent(logDate)}/acted`, { actedOn });

// coach
export const sendCoachMessage = (message: string, mode: ChatMode = "vent") =>
  send<CoachReply>("POST", "/api/coach/messages", { message, mode });
export const getCoachHistory = () => get<ChatMessage[]>("/api/coach/messages");
export const clearCoachHistory = () => request<void>("DELETE", "/api/coach/messages");
/** No login needed. */
export const getCoachDisclaimer = () => publicGet<{ disclaimer: string }>("/api/coach/disclaimer");

// health (no login needed): also wakes the sleeping free-tier server early
export const getHealth = () =>
  publicGet<{ status: string; environment?: string; models?: { available: boolean; version?: string | null; reason?: string | null } }>("/api/health");

// notifications
export const getNotifications = () => get<AppNotification[]>("/api/notifications");
export const markNotificationsRead = (ids: string[]) => send<void>("POST", "/api/notifications/read", { ids });
