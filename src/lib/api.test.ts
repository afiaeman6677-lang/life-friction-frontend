/**
 * API client + response normalizers (no network: fetch and Firebase are stubbed).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MSG } from "./messages";
import { levelForScore, normalizeDashboard, normalizeForecast, normalizeWeeklyReport, score, text } from "./normalize";

const getIdToken = vi.fn();
const authStateReady = vi.fn().mockResolvedValue(undefined);
let currentUser: { getIdToken: typeof getIdToken } | null = { getIdToken };
vi.mock("./firebase", () => ({
  firebaseAuth: () => ({ authStateReady, get currentUser() { return currentUser; } }),
}));

const {
  ApiError,
  camelize,
  getTodayLog,
  snakeKeys,
  markNotificationsRead,
  getHabits,
  getOutcomePrompt,
  postDailyLog,
  getConsistencyHistory,
  getResistency,
  getCoachDisclaimer,
  getHealth,
  getWeeklyReport,
  markInterventionActed,
  addHabit,
  addCustomHabit,
} = await import("./api");

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  vi.clearAllMocks();
  currentUser = { getIdToken };
  getIdToken.mockResolvedValue("tok-1");
});

describe("case conversion", () => {
  it("camelizes nested response keys, leaving data values alone", () => {
    expect(camelize({ top_driver: "x", trend_7d: { points: [{ log_date: "d" }] } })).toEqual({ topDriver: "x", trend7d: { points: [{ logDate: "d" }] } });
  });
  it("snake-cases request bodies", () => {
    expect(snakeKeys({ sleepHours: 7, actedOn: true })).toEqual({ sleep_hours: 7, acted_on: true });
  });
});

describe("request()", () => {
  it("sends the Firebase token and timezone, and camelizes the answer", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { log_date: "2026-12-04", sleep_hours: 7 }));
    const log = await getTodayLog();
    expect(log).toEqual({ logDate: "2026-12-04", sleepHours: 7 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/logs\/today$/);
    expect(init.headers.Authorization).toBe("Bearer tok-1");
    expect(init.headers["X-Timezone"]).toBeTruthy();
  });

  it("retries once with a fresh token after a 401", async () => {
    getIdToken.mockResolvedValueOnce("old").mockResolvedValueOnce("fresh");
    fetchMock.mockResolvedValueOnce(json(401, { code: "unauthorized", message: "Please log in to continue." })).mockResolvedValueOnce(json(200, { positive: [], negative: [] }));
    await getHabits();
    expect(getIdToken).toHaveBeenNthCalledWith(2, true);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer fresh");
  });

  it("surfaces the backend's message and request id", async () => {
    fetchMock.mockResolvedValueOnce(json(422, { code: "validation_error", message: "Please answer every question.", request_id: "abc" }));
    await expect(getHabits()).rejects.toMatchObject({ code: "validation_error", message: "Please answer every question.", status: 422, requestId: "abc" });
  });

  it("reads FastAPI's default 422 body too", async () => {
    fetchMock.mockResolvedValueOnce(json(422, { detail: [{ msg: "Field required" }] }));
    await expect(getHabits()).rejects.toMatchObject({ message: "Field required" });
  });

  it("maps a network failure to MSG-17", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(getHabits()).rejects.toMatchObject({ code: "network", message: MSG.network });
  });

  it("fails as 'unauthorized' when nobody is signed in, without calling the API", async () => {
    currentUser = null;
    await expect(getHabits()).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles 204 No Content", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(markNotificationsRead(["a"])).resolves.toBeUndefined();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ ids: ["a"] });
  });

  it("reads the 'How did yesterday go?' prompt and sends the rating nested, values untouched", async () => {
    fetchMock.mockResolvedValueOnce(
      json(200, { log_date: "2026-12-07", outcome: { productivity: "Low", focus: null, friction: "Low Motivation", recorded_at: "2026-12-08T09:00:00Z" } }),
    );
    expect(await getOutcomePrompt()).toEqual({
      logDate: "2026-12-07",
      outcome: { productivity: "Low", focus: null, friction: "Low Motivation", recordedAt: "2026-12-08T09:00:00Z" },
    });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/logs\/outcome-prompt$/);

    fetchMock.mockResolvedValueOnce(json(201, {}));
    await postDailyLog({ sleepHours: 7, stress: "Low", workload: "Light", mood: "Good", progress: "Partially done", yesterday: { focus: "High", friction: "None" } });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      sleep_hours: 7,
      stress: "Low",
      workload: "Light",
      mood: "Good",
      progress: "Partially done",
      yesterday: { focus: "High", friction: "None" },
    });
  });
});

describe("normalizers", () => {
  it("score(): bands, fractions and nested values", () => {
    expect(score(72)).toBe(72);
    expect(score(0.5)).toBe(50);
    expect(score({ pct: 61.4 })).toBe(61);
    expect(score("x")).toBeNull();
    expect(levelForScore(40)).toBe("Low");
    expect(levelForScore(41)).toBe("Medium");
    expect(levelForScore(71)).toBe("High");
  });

  it("text(): strings, small objects, snake_case feature names", () => {
    expect(text(" hi ")).toBe("hi");
    expect(text({ message: "m" })).toBe("m");
    expect(text({ feature: "sleep_hours" })).toBe("Sleep hours");
    expect(text(5)).toBe("");
  });

  it("normalizeDashboard(): the documented shape", () => {
    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const d = normalizeDashboard(
      camelize({
        consistency: 42,
        resistency: null,
        has_log_today: true,
        last_log: { log_date: key, sleep_hours: 6.5, stress: "High", workload: "Heavy", mood: "Low", progress: "Nothing started" },
        analysis: {
          productivity: { level: "Low", pct: 31, probs: { Low: 0.6, Medium: 0.3, High: 0.1 } },
          focus: { level: "medium", pct: 55 },
          friction: { label: "Fatigue", confidence: 0.82 },
          explanations: { productivity: { top_driver: "Good mood", top_affector: { feature: "sleep_hours" } } },
          procrastination: { banner: "Heads up" },
          warnings: ["Low sleep"],
          intervention: { id: key, title: "Lighten the load", message: "Pick 2 tasks", vent_mode: false },
          suggestion: "Rest",
        },
        trend_7d: { available: true, points: [{ date: key, productivity: 31, focus: 55 }] },
        time_of_day: { available: true, buckets: [{ bucket: "Morning", avg: 70, count: 3 }], best_bucket: "Morning" },
        patterns: ["Sleep matters"],
      }),
    );
    expect(d.productivity).toMatchObject({ level: "Low", pct: 31 });
    expect(d.productivity?.probs?.Low).toBeCloseTo(60);
    expect(d.focus?.level).toBe("Medium");
    expect(d.friction).toEqual({ label: "Fatigue", confidence: 82 });
    expect(d.topAffector).toBe("Sleep hours");
    expect(d.resistency).toBeNull();
    expect(d.trend).toHaveLength(7);
    expect(d.trend[6]).toMatchObject({ productivity: 31, focus: 55 });
    expect(d.trend[0].productivity).toBeNull();
    expect(d.timeOfDay).toEqual([{ bucket: "Morning", avg: 70, count: 3, enough: true }]);
    expect(d.intervention).toMatchObject({ title: "Lighten the load", ventMode: false, actedOn: null });
    expect(d.insights).toEqual(["Sleep matters"]);
  });

  it("normalizeDashboard(): the backend's real field names (time_of_day, patterns)", () => {
    // Shapes copied from backend app/services/insights.py (time_of_day(), correlations()).
    expect(normalizeDashboard(camelize({ time_of_day: { available: false, message: "Keep logging (2/7).", buckets: [], best_bucket: null } }))).toMatchObject({
      timeOfDayAvailable: false,
      timeOfDayMessage: "Keep logging (2/7).",
    });
    const unlocked = normalizeDashboard(
      camelize({
        time_of_day: {
          available: true,
          best_bucket: "Night",
          buckets: [
            { bucket: "Morning", count: 1, enough: false, avg_productivity: null, avg_focus: null, message: "Not enough" },
            { bucket: "Night", count: 4, enough: true, avg_productivity: 72, avg_focus: 60, message: null },
          ],
        },
        patterns: {
          available: true,
          message: null,
          items: [{ x: "sleep", y: "productivity", r: 0.62, text: "Better sleep tends to come with higher productivity for you (r = 0.62)." }],
        },
      }),
    );
    expect(unlocked.timeOfDay).toEqual([
      { bucket: "Morning", avg: 0, count: 1, enough: false },
      { bucket: "Night", avg: 72, count: 4, enough: true },
    ]);
    expect(unlocked.bestBucket).toBe("Night");
    expect(unlocked.insights).toEqual(["Better sleep tends to come with higher productivity for you (r = 0.62)."]);

    const locked = normalizeDashboard(
      camelize({ patterns: { available: false, message: "Log 4 more days to unlock your insights.", items: [] } }),
    );
    expect(locked.insights).toEqual(["Log 4 more days to unlock your insights."]);
  });

  it("normalizeDashboard(): survives an empty / unexpected payload", () => {
    for (const raw of [null, {}, { analysis: "nope", trend_7d: 5 }]) {
      const d = normalizeDashboard(raw);
      expect(d.productivity).toBeNull();
      expect(d.lastLog).toBeNull();
      expect(d.trend).toEqual([]);
      expect(d.warnings).toEqual([]);
    }
  });

  it("normalizeForecast(): available flag and scores", () => {
    expect(normalizeForecast({ available: false, message: "Need 3 logs" })).toMatchObject({ available: false, message: "Need 3 logs", productivity: null });
    const f = normalizeForecast({ available: true, productivity: { level: "High", pct: 80 }, focus: "Medium", consistency: 55, resistency: 0.4, warnings: [{ message: "w" }] });
    expect(f).toMatchObject({ available: true, consistency: 55, resistency: 40, warnings: ["w"] });
    expect(f.focus).toMatchObject({ level: "Medium", pct: 55 });
  });
});

describe("full backend contract (shapes from backend app/services/insights.py + app_routes.py)", () => {
  it("normalizeDashboard(): every field of insights.dashboard()", () => {
    const d = normalizeDashboard(
      camelize({
        date: "2026-12-08",
        has_log_today: false,
        no_log_message: "You haven't checked in today",
        consistency: 15,
        resistency: 50,
        total_logs: 4,
        last_log: { log_date: "2026-12-07", sleep_hours: 6, stress: "Low", workload: "Light", mood: "Good", progress: "Partially done", time_bucket: "Night" },
        analysis: {
          status: "ok",
          message: null,
          productivity: { level: "Medium", pct: 58, probs: { Low: 0.2, Medium: 0.5, High: 0.3 } },
          focus: { level: "Low", pct: 34, probs: {} },
          friction: { label: "Fatigue", confidence: 0.81, probs: {} },
          explanations: {
            productivity: { top_driver: null, top_affector: null, ranked: [], message: "Your inputs were balanced today, no single factor stood out." },
            focus: null,
          },
          procrastination: { risk: "High", signals: ["repeated_not_started"], banner: "Looks like starting has been hard lately." },
          warnings: [],
          intervention: { id: "2026-12-07", rule_id: "R1", code: "reduce_workload", title: "Lighten today's load", message: "m", vent_mode: false, acted_on: true },
          suggestion: "s",
        },
        trend_7d: {
          available: false,
          message: "Trends appear after your second check-in.",
          points: [{ date: "2026-12-07", label: "Mon", productivity_pct: 58, productivity_level: "Medium", focus_pct: 34, focus_level: "Low" }],
        },
        time_of_day: { available: false, message: "Keep logging, insights unlock after 7 check-ins (4/7).", buckets: [], best_bucket: null },
        patterns: { available: false, message: "Keep logging, insights unlock after 7 check-ins (4/7).", items: [] },
      }),
    );
    expect(d).toMatchObject({
      date: "2026-12-08",
      hasLogToday: false,
      noLogMessage: "You haven't checked in today",
      totalLogs: 4,
      consistency: 15,
      resistency: 50,
      topDriver: "",
      topAffector: "",
      explanationMessage: "Your inputs were balanced today, no single factor stood out.",
      procrastinationRisk: "High",
      procrastinationBanner: "Looks like starting has been hard lately.",
      intervention: { id: "2026-12-07", ventMode: false, actedOn: true },
      trendAvailable: false,
      trendMessage: "Trends appear after your second check-in.",
      timeOfDayAvailable: false,
    });
    expect(d.friction).toEqual({ label: "Fatigue", confidence: 81 });
    expect(d.lastLog?.timeBucket).toBe("Night");
  });

  it("normalizeDashboard(): a brand-new account (analysis and last_log are null)", () => {
    const d = normalizeDashboard(camelize({ date: "2026-12-08", has_log_today: false, consistency: 0, resistency: null, total_logs: 0, last_log: null, analysis: null }));
    expect(d).toMatchObject({ lastLog: null, productivity: null, intervention: null, resistency: null, totalLogs: 0 });
  });

  it("normalizeForecast(): friction, risk, date and the balanced-explanation message", () => {
    const f = normalizeForecast(
      camelize({
        available: true,
        message: null,
        date: "2026-12-09",
        assumed_inputs: { sleep_hours: 6.5 },
        consistency: 20,
        resistency: null,
        warnings: ["Short sleep three nights running"],
        procrastination_risk: "Medium",
        friction: { label: "Cognitive Overload", probs: {} },
        productivity: { level: "Low", pct: 30, probs: { Low: 0.7 } },
        focus: { level: "High", pct: 80, probs: {} },
        explanations: { productivity: { top_driver: { feature: "progress", text: "Steady task progress" }, top_affector: null, message: null }, focus: null },
      }),
    );
    expect(f).toMatchObject({
      available: true,
      date: "2026-12-09",
      friction: "Cognitive Overload",
      procrastinationRisk: "Medium",
      resistency: null,
      topDriver: "Steady task progress",
      topAffector: "",
      explanationMessage: "",
      warnings: ["Short sleep three nights running"],
    });
    // Fewer than 3 logs: only the message matters.
    expect(normalizeForecast(camelize({ available: false, message: "Your forecast will appear after 3 check-ins." }))).toMatchObject({
      available: false,
      message: "Your forecast will appear after 3 check-ins.",
      friction: null,
      procrastinationRisk: null,
    });
  });

  it("normalizeWeeklyReport(): available and locked weeks", () => {
    expect(
      normalizeWeeklyReport(
        camelize({
          week_start: "2026-12-07",
          week_end: "2026-12-13",
          checkins: 4,
          available: true,
          message: null,
          avg_productivity: { pct: 62, level: "Medium" },
          avg_focus: { pct: 75, level: "High" },
          best_day: { date: "2026-12-09", label: "Wednesday" },
          most_frequent_friction: "Distraction",
          consistency_change: -3,
        }),
      ),
    ).toEqual({
      weekStart: "2026-12-07",
      weekEnd: "2026-12-13",
      checkins: 4,
      available: true,
      message: "",
      avgProductivity: { pct: 62, level: "Medium" },
      avgFocus: { pct: 75, level: "High" },
      bestDay: { date: "2026-12-09", label: "Wednesday" },
      mostFrequentFriction: "Distraction",
      consistencyChange: -3,
    });
    expect(
      normalizeWeeklyReport(camelize({ week_start: "2026-12-07", week_end: "2026-12-13", checkins: 1, available: false, message: "Not enough check-ins this week for a full report." })),
    ).toMatchObject({ available: false, checkins: 1, avgProductivity: null, bestDay: null, mostFrequentFriction: null, consistencyChange: 0 });
  });

  it("calls the reports and scores endpoints with their query parameters", async () => {
    fetchMock.mockResolvedValueOnce(json(200, { week_start: "2026-11-30", checkins: 0, available: false, message: "x" }));
    expect((await getWeeklyReport("2026-11-30")).weekStart).toBe("2026-11-30");
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/reports\/weekly\?week_start=2026-11-30$/);

    fetchMock.mockResolvedValueOnce(json(200, [{ date: "2026-12-07", score: 12 }]));
    expect(await getConsistencyHistory(90)).toEqual([{ date: "2026-12-07", score: 12 }]);
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/scores\/consistency\?days=90$/);

    fetchMock.mockResolvedValueOnce(json(200, { resistency: null }));
    expect(await getResistency()).toEqual({ resistency: null });
  });

  it("marks an intervention by its id with a snake_case body", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await markInterventionActed("2026-12-07", true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/interventions\/2026-12-07\/acted$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ acted_on: true });
  });

  it("adds a catalogue habit by id, or the student's own habit by name and kind", async () => {
    const empty = { positive: [], negative: [], resistency: null, ai_insight: "", max_per_kind: 5 };
    fetchMock.mockResolvedValueOnce(json(201, empty)).mockResolvedValueOnce(json(201, empty));
    await addHabit("regular_breaks");
    await addCustomHabit("Read for 20 minutes", "positive");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ habit_id: "regular_breaks" });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: "Read for 20 minutes", kind: "positive" });
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/habits$/);
  });

  it("calls the public endpoints (disclaimer, health) without a login token", async () => {
    currentUser = null; // works even when signed out
    fetchMock.mockResolvedValueOnce(json(200, { disclaimer: "Not a replacement for therapy." }));
    expect(await getCoachDisclaimer()).toEqual({ disclaimer: "Not a replacement for therapy." });
    expect(fetchMock.mock.calls[0][1]?.headers?.Authorization).toBeUndefined();

    fetchMock.mockResolvedValueOnce(json(200, { status: "ok", models: { available: true, version: "v1", reason: null } }));
    expect(await getHealth()).toMatchObject({ status: "ok", models: { available: true } });
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/health$/);
  });
});

describe("mergeMe()", () => {
  it("keeps the routing hint `next` when a PATCH /auth/me response (UserOut, no `next`) arrives", async () => {
    const { mergeMe, peekQuery, setQueryData } = await import("./query");
    const base = { id: "u", email: "a@b.c", fullName: "Ali", timezone: "UTC", language: "en", notificationsEnabled: true, retrainingConsent: false, isVerified: true, onboarded: true };
    setQueryData("me", { ...base, next: "dashboard" });
    mergeMe({ ...base, fullName: "Ali Khan" });
    expect(peekQuery("me")).toMatchObject({ fullName: "Ali Khan", next: "dashboard" });
  });
});
