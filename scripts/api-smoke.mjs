/**
 * Live API smoke test: signs in as a real (verified) account and calls every endpoint the app uses,
 * then runs the app's own response readers over the results.
 *
 *   PowerShell:
 *     $env:SMOKE_EMAIL="you@example.com"; $env:SMOKE_PASSWORD="your-password"
 *     node scripts/api-smoke.mjs            # read-only (safe)
 *     node scripts/api-smoke.mjs --write    # also tests saving: re-saves today's check-in with the SAME answers,
 *                                           # sets the same profile values, and adds/ticks/removes one habit
 *     node scripts/api-smoke.mjs --coach    # also sends ONE test message to the AI Coach (stays in the history)
 *
 * The password is read from the environment only; it is never written to disk or printed.
 * Firebase key and API URL come from .env.local.
 */
import { readFileSync } from "node:fs";
import { normalizeDashboard, normalizeForecast, normalizeWeeklyReport } from "../src/lib/normalize.ts";

const args = new Set(process.argv.slice(2));
const WRITE = args.has("--write");
const COACH = args.has("--coach");

/* ---------- env ---------- */
const env = {};
try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch {
  console.error("Could not read frontend/.env.local");
  process.exit(2);
}
const API = (env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const KEY = env.NEXT_PUBLIC_FIREBASE_API_KEY;
const EMAIL = process.env.SMOKE_EMAIL;
const PASSWORD = process.env.SMOKE_PASSWORD;
if (!KEY || !EMAIL || !PASSWORD) {
  console.error("Set SMOKE_EMAIL and SMOKE_PASSWORD (and NEXT_PUBLIC_FIREBASE_API_KEY in .env.local).");
  process.exit(2);
}

/* ---------- helpers ---------- */
const camelize = (v) => {
  if (Array.isArray(v)) return v.map(camelize);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()), camelize(x)]));
  return v;
};
const results = [];
const record = (status, name, detail = "") => {
  results.push({ status, name });
  const icon = status === "PASS" ? "✅" : status === "WARN" ? "⚠️ " : status === "SKIP" ? "⏭️ " : "❌";
  console.log(`${icon} ${name}${detail ? `  — ${detail}` : ""}`);
};
const check = (name, ok, detail) => record(ok ? "PASS" : "FAIL", name, detail);
const short = (v, n = 220) => {
  const t = JSON.stringify(v);
  return t && t.length > n ? `${t.slice(0, n)}…` : t;
};

let token = "";
async function call(method, path, body, { auth = true } = {}) {
  const t0 = Date.now();
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      "X-Timezone": Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(70_000),
  });
  let json = null;
  const raw = await res.text();
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch {
    json = raw;
  }
  return { status: res.status, ms: Date.now() - t0, json, camel: camelize(json) };
}
/** Expects `status`; reports with timing. Returns the response. */
async function expectCall(name, method, path, body, status = 200, opts) {
  try {
    const r = await call(method, path, body, opts);
    const ok = Array.isArray(status) ? status.includes(r.status) : r.status === status;
    check(name, ok, `${method} ${path} → ${r.status} (${r.ms} ms)${ok ? "" : ` ${short(r.json)}`}`);
    return r;
  } catch (e) {
    check(name, false, `${method} ${path} → ${e.message}`);
    return { status: 0, json: null, camel: null };
  }
}

/* ---------- run ---------- */
console.log(`API: ${API}\nMode: read-only${WRITE ? " + write" : ""}${COACH ? " + coach" : ""}\n`);

// 0. Server + models
const health = await expectCall("Health", "GET", "/api/health", undefined, 200, { auth: false });
check("Models loaded", health.json?.models?.available === true, short(health.json?.models));

// 1. Sign in with Firebase (REST)
{
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }),
  });
  const j = await r.json();
  if (!r.ok) {
    check("Firebase sign-in", false, j?.error?.message || r.status);
    process.exit(1);
  }
  token = j.idToken;
  check("Firebase sign-in", true, "got an ID token");
}

// 2. Error format
{
  const r = await call("GET", "/api/auth/me", undefined, { auth: false });
  check("401 without token has {code, message, request_id}", r.status === 401 && r.json?.code && r.json?.message && r.json?.request_id, short(r.json));
}

// 3. Auth + profile
const me = await expectCall("Me", "GET", "/api/auth/me");
const m = me.camel ?? {};
check("Me has id/email/fullName/next", !!(m.id && m.email && m.fullName && m.next), `next=${m.next}, onboarded=${m.onboarded}, tz=${m.timezone}`);
check("Me.next is a known value", ["onboarding", "check_in", "dashboard"].includes(m.next), m.next);
const profile = await expectCall("Profile", "GET", "/api/profile");
check("Profile is an object or null", profile.json === null || typeof profile.json === "object");

// 4. Logs
const today = await expectCall("Today's log", "GET", "/api/logs/today");
check("Today's log is null or has logDate", today.json === null || !!today.camel?.logDate, short(today.json, 160));
const logs = await expectCall("List logs", "GET", "/api/logs?limit=30");
check("Logs is an array", Array.isArray(logs.json), `${logs.json?.length ?? "?"} logs`);
const bad = await call("POST", "/api/logs/daily", {});
check("Empty check-in is rejected with a readable message", bad.status >= 400 && bad.status < 500 && !!(bad.json?.message || bad.json?.detail), short(bad.json, 160));

// 5. Dashboard (through the app's own reader)
const dashRes = await expectCall("Dashboard", "GET", "/api/dashboard/current");
if (dashRes.status === 200) {
  const d = normalizeDashboard(dashRes.camel);
  console.log("   shape → analysis keys:", Object.keys(dashRes.camel?.analysis ?? {}).join(", ") || "(none)");
  check("Dashboard: consistency is a number", typeof d.consistency === "number", `consistency=${d.consistency}, resistency=${d.resistency}`);
  if (d.lastLog) {
    check("Dashboard: productivity + focus levels read", !!(d.productivity && d.focus), `P=${d.productivity?.level}/${d.productivity?.pct}  F=${d.focus?.level}/${d.focus?.pct}`);
    check("Dashboard: friction read", !!d.friction, short(d.friction));
    check("Dashboard: top driver / affector read", !!(d.topDriver || d.topAffector), `driver="${d.topDriver}" affector="${d.topAffector}"`);
    check("Dashboard: intervention read", !!d.intervention, short(d.intervention, 140));
    check("Dashboard: trend read", d.trend.length > 0 || dashRes.camel?.trend7d?.available === false, `${d.trend.length} points, available=${d.trendAvailable}`);
    if (!d.trend.length) console.log("   raw trend_7d →", short(dashRes.json?.trend_7d, 300));
    check("Dashboard: time-of-day read", d.timeOfDay.length > 0 || dashRes.camel?.timeOfDay?.available === false, short(d.timeOfDay, 160));
    if (!d.timeOfDay.length) console.log("   raw time_of_day →", short(dashRes.json?.time_of_day, 300));
    if (!d.suggestion) record("WARN", "Dashboard: no suggestion text found", short(dashRes.camel?.analysis?.suggestion));
    if (!d.insights.length) console.log("   (no behavioural insights returned; raw patterns →", short(dashRes.json?.patterns, 200), ")");
  } else {
    record("SKIP", "Dashboard predictions", `no check-in yet (status="${d.status}", message="${d.message}")`);
  }
}

// 6. Forecast
const fcRes = await expectCall("Forecast", "GET", "/api/dashboard/forecast");
if (fcRes.status === 200) {
  const f = normalizeForecast(fcRes.camel);
  if (f.available) {
    check("Forecast: levels read", !!(f.productivity && f.focus), `P=${f.productivity?.level}/${f.productivity?.pct}  F=${f.focus?.level}/${f.focus?.pct}`);
    check("Forecast: probabilities present", !!(f.productivity?.probs || f.focus?.probs), short(f.productivity?.probs));
    check("Forecast: consistency/resistency read", f.consistency !== null, `consistency=${f.consistency}, resistency=${f.resistency}`);
  } else record("SKIP", "Forecast predictions", `not available yet: "${f.message}"`);
}

// 7. Reports + scores
const weekly = await expectCall("Weekly report", "GET", "/api/reports/weekly");
console.log("   weekly keys →", Object.keys(weekly.json ?? {}).join(", ") || "(none)");
if (weekly.json) {
  const w = normalizeWeeklyReport(camelize(weekly.json));
  check("Weekly report reads (week start + check-ins)", !!w.weekStart, `${w.weekStart}, ${w.checkins} check-ins, available=${w.available}`);
  if (w.available) check("Weekly report has averages", !!(w.avgProductivity && w.avgFocus), short(w, 160));
}
const cons = await expectCall("Consistency series", "GET", "/api/scores/consistency?days=7");
check("Consistency series is an array", Array.isArray(cons.json), short(cons.json?.[0], 120));
await expectCall("Resistency score", "GET", "/api/scores/resistency");

// 8. Habits
const habits = await expectCall("Habits", "GET", "/api/habits");
const h = habits.camel ?? {};
check("Habits: positive/negative arrays + maxPerKind", Array.isArray(h.positive) && Array.isArray(h.negative) && typeof h.maxPerKind === "number", `${h.positive?.length}+/${h.negative?.length}-, max ${h.maxPerKind}, resistency=${h.resistency}`);
const first = h.positive?.[0] ?? h.negative?.[0];
if (first) check("Habit has id/name/kind/icon/todayStatus", ["id", "name", "kind", "icon"].every((k) => k in first) && "todayStatus" in first, short(first, 200));
const cat = await expectCall("Habit catalogue", "GET", "/api/habits/catalogue");
check("Catalogue is an array with ids", Array.isArray(cat.json) && cat.json.every((c) => c.id && c.kind), `${cat.json?.length} habits`);

// 9. Notifications + coach
const notes = await expectCall("Notifications", "GET", "/api/notifications");
check("Notifications is an array", Array.isArray(notes.json), `${notes.json?.length} items`);
const hist = await expectCall("Coach history", "GET", "/api/coach/messages");
check("Coach history is an array", Array.isArray(hist.json), `${hist.json?.length} messages`);
await expectCall("Coach disclaimer (public)", "GET", "/api/coach/disclaimer", undefined, 200, { auth: false });

/* ---------- write tests (opt-in) ---------- */
if (WRITE) {
  console.log("\n— write tests —");
  await expectCall("PATCH me (same values)", "PATCH", "/api/auth/me", { notifications_enabled: m.notificationsEnabled, retraining_consent: m.retrainingConsent, timezone: m.timezone });

  if (profile.json && profile.camel?.commitmentAccepted) {
    const p = profile.json;
    const put = await expectCall("PUT profile (same values)", "PUT", "/api/profile", {
      behavior_types: p.behavior_types, friction_factors: p.friction_factors, other_factor: p.other_factor ?? null, goals: p.goals, commitment_accepted: true,
    });
    check("Profile round-trips", put.status === 200 && put.json?.commitment_accepted === true);
  } else record("SKIP", "PUT profile", "no completed profile on this account");

  if (today.json) {
    const t = today.json;
    const post = await expectCall("POST daily log (same answers)", "POST", "/api/logs/daily", {
      sleep_hours: t.sleep_hours, stress: t.stress, workload: t.workload, mood: t.mood, progress: t.progress,
    }, 201);
    if (post.status === 201) {
      const d = normalizeDashboard(post.camel);
      check("POST daily log returns a readable dashboard", !!(d.productivity && d.focus), `P=${d.productivity?.level} F=${d.focus?.level}`);
    }
  } else record("SKIP", "POST daily log", "no check-in today to re-save (do one in the app, then re-run with --write)");

  const room = (h.positive?.length ?? 0) < (h.maxPerKind ?? 0);
  const candidate = (cat.json ?? []).find((c) => c.kind === "positive" && !c.tracked);
  if (candidate && room) {
    const add = await expectCall(`Add habit "${candidate.name}"`, "POST", "/api/habits", { habit_id: candidate.id }, 201);
    check("Added habit appears in the list", !!add.json?.positive?.some((x) => x.id === candidate.id));
    const tick = await expectCall("Tick habit as done", "PUT", `/api/habits/${candidate.id}/check`, { status: "done" });
    check("Tick is reflected", tick.json?.positive?.find((x) => x.id === candidate.id)?.today_status === "done");
    await expectCall("Clear the tick", "PUT", `/api/habits/${candidate.id}/check`, { status: null });
    const del = await expectCall("Remove habit again", "DELETE", `/api/habits/${candidate.id}`);
    check("Removed habit is gone", !del.json?.positive?.some((x) => x.id === candidate.id));
  } else record("SKIP", "Habit add/tick/remove", room ? "no untracked positive habit left" : "positive list is full");

  await expectCall("Mark notifications read (none)", "POST", "/api/notifications/read", { ids: [] }, 204);
}

if (COACH) {
  console.log("\n— coach test —");
  const c = await expectCall("Send a Vent Mode message", "POST", "/api/coach/messages", { message: "This is an automated API test. Please ignore.", mode: "vent" }, 200);
  const cc = c.camel ?? {};
  check("Coach reply has text, emotion, disclaimer", !!(cc.reply?.text && cc.emotion && cc.disclaimer), `emotion=${cc.emotion}, crisis=${cc.crisis}`);
  check("Coach reply is attributed to the coach", cc.reply?.sender === "coach" && cc.userMessage?.sender === "user");
}

/* ---------- summary ---------- */
const count = (s) => results.filter((r) => r.status === s).length;
console.log(`\n${count("PASS")} passed, ${count("FAIL")} failed, ${count("WARN")} warnings, ${count("SKIP")} skipped`);
if (!WRITE) console.log("Tip: add --write to also test saving (it only re-saves your existing data).");
process.exit(count("FAIL") ? 1 : 0);
