/**
 * API client + response normalizers (no network: fetch and Firebase are stubbed).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MSG } from "./messages";
import { levelForScore, normalizeDashboard, normalizeForecast, score, text } from "./normalize";

const getIdToken = vi.fn();
const authStateReady = vi.fn().mockResolvedValue(undefined);
let currentUser: { getIdToken: typeof getIdToken } | null = { getIdToken };
vi.mock("./firebase", () => ({
  firebaseAuth: () => ({ authStateReady, get currentUser() { return currentUser; } }),
}));

const { ApiError, camelize, getTodayLog, snakeKeys, markNotificationsRead, getHabits, getOutcomePrompt, postDailyLog } = await import("./api");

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
    expect(d.timeOfDay).toEqual([{ bucket: "Morning", avg: 70, count: 3 }]);
    expect(d.intervention).toMatchObject({ title: "Lighten the load", ventMode: false });
    expect(d.insights).toEqual(["Sleep matters"]);
  });

  it("normalizeDashboard(): the backend's real field names (time_of_day, patterns)", () => {
    // Shapes copied from backend app/services/insights.py (time_of_day(), correlations()).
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
      { bucket: "Morning", avg: 0, count: 1 },
      { bucket: "Night", avg: 72, count: 4 },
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
