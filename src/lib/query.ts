/**
 * A tiny shared data cache for API reads (no extra dependency).
 *
 *   const { data, error, loading, reload } = useQuery("dashboard");
 *
 * - One entry per query name, shared by every component that asks for it.
 * - Cached data is shown instantly and re-fetched in the background when it is older than
 *   STALE_MS, or after `invalidate()` / a mutation calls `setQueryData()`.
 * - `clearQueries()` must run on login / logout so one account never sees another's data.
 */
import { useEffect, useSyncExternalStore } from "react";
import * as api from "./api";
import { ApiError } from "./api";
import { MSG } from "./messages";
import type { User } from "@/types";

/** Progress page: how far back the consistency chart and check-in history go. */
export const HISTORY_DAYS = 90;

const QUERIES = {
  me: api.getMe,
  profile: api.getProfile,
  todayLog: api.getTodayLog,
  outcomePrompt: api.getOutcomePrompt,
  dashboard: api.getDashboard,
  forecast: api.getForecast,
  weeklyReport: () => api.getWeeklyReport(),
  consistencyHistory: () => api.getConsistencyHistory(HISTORY_DAYS),
  logHistory: () => api.listLogs(HISTORY_DAYS),
  habits: api.getHabits,
  catalogue: api.getHabitCatalogue,
  coachHistory: api.getCoachHistory,
  coachDisclaimer: api.getCoachDisclaimer,
  notifications: api.getNotifications,
} as const;

export type QueryName = keyof typeof QUERIES;
type DataOf<N extends QueryName> = Awaited<ReturnType<(typeof QUERIES)[N]>>;

type Status = "idle" | "loading" | "ready" | "error";
interface Entry {
  status: Status;
  data: unknown;
  error: ApiError | null;
  /** Needs a refetch (set by invalidate). */
  stale: boolean;
  /** Bumped by invalidate / setQueryData so an in-flight response that predates them is discarded. */
  gen: number;
  at: number;
}

const STALE_MS = 30_000;
const IDLE: Entry = { status: "idle", data: undefined, error: null, stale: false, gen: 0, at: 0 };

const entries = new Map<QueryName, Entry>();
const listeners = new Set<() => void>();

const entry = (name: QueryName) => entries.get(name) ?? IDLE;
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
function put(name: QueryName, e: Entry) {
  entries.set(name, e);
  listeners.forEach((l) => l());
}

export function loadQuery(name: QueryName) {
  const cur = entry(name);
  if (cur.status === "loading") return;
  const gen = cur.gen;
  put(name, { ...cur, status: "loading", error: null });
  QUERIES[name]().then(
    (data) => {
      const now = entry(name);
      if (now.gen !== gen) {
        // A mutation landed while this request was in flight: its result may be out of date.
        const has = now.data !== undefined;
        put(name, { ...now, status: has ? "ready" : "idle", stale: has });
        return;
      }
      put(name, { status: "ready", data, error: null, stale: false, gen, at: Date.now() });
    },
    (err: unknown) => {
      put(name, { ...entry(name), status: "error", error: err instanceof ApiError ? err : new ApiError("unknown", MSG.server), stale: false });
    },
  );
}

/** Replace a query's data with a mutation's response. */
export function setQueryData<N extends QueryName>(name: N, data: DataOf<N> | ((prev: DataOf<N> | undefined) => DataOf<N>)) {
  const cur = entry(name);
  const next = typeof data === "function" ? (data as (p: DataOf<N> | undefined) => DataOf<N>)(cur.data as DataOf<N> | undefined) : data;
  put(name, { status: "ready", data: next, error: null, stale: false, gen: cur.gen + 1, at: Date.now() });
}

/**
 * Applies a PATCH /api/auth/me response. It has no `next`, so it is merged into the cached `me`
 * (replacing it would drop the routing hint the app shell and onboarding rely on).
 */
export function mergeMe(user: User) {
  const prev = entry("me").data as DataOf<"me"> | undefined;
  if (prev) setQueryData("me", { ...prev, ...user });
  else invalidate("me");
}

/** Mark queries out of date; mounted components refetch right away, others on next visit. */
export function invalidate(...names: QueryName[]) {
  for (const name of names) {
    const cur = entry(name);
    if (cur.status === "idle") continue;
    put(name, { ...cur, stale: true, gen: cur.gen + 1 });
  }
}

/** Current cached data without subscribing (undefined if never loaded). */
export const peekQuery = <N extends QueryName>(name: N) => entry(name).data as DataOf<N> | undefined;

export function clearQueries() {
  entries.clear();
  listeners.forEach((l) => l());
}

export function useQuery<N extends QueryName>(name: N) {
  const e = useSyncExternalStore(
    subscribe,
    () => entry(name),
    () => IDLE,
  );

  useEffect(() => {
    if (e.status === "idle" || (e.stale && e.status !== "loading")) loadQuery(name);
  }, [name, e.status, e.stale]);

  // On mount: retry after an error, and refresh data that has been sitting in the cache a while.
  useEffect(() => {
    const cur = entry(name);
    if (cur.status === "error" || (cur.status === "ready" && Date.now() - cur.at > STALE_MS)) loadQuery(name);
  }, [name]);

  return {
    data: e.data as DataOf<N> | undefined,
    error: e.status === "error" ? e.error : null,
    /** True until the first response for this query arrives. */
    loading: e.data === undefined && e.status !== "error",
    reload: () => loadQuery(name),
  };
}
