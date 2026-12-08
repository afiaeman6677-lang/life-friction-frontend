# LifeFriction — Project Brief (Frontend)

A short summary of the scope document, the workflow docs and the prototypes. Use it to build the website without rereading everything.

## 1. What the product is

A **responsive web app** for university students. The student spends 5–10 seconds a day logging how they feel. The system then works in three layers:

| Layer | Question | How (backend) | What the UI shows |
|---|---|---|---|
| **Diagnose** (7.3) | What problem is happening? | XGBoost | Friction type: *Fatigue, Distraction, Low Motivation, Cognitive Overload* |
| **Predict** (7.4) | What will happen next? | Random Forest ×2 + SHAP | Productivity & Focus: *Low / Medium / High*, plus the **top driver** and **top affector** |
| **Prescribe** (7.5, 7.6) | What should we do? | JITAI rule engine + GPT-4/RAG | Intervention card, nudges, AI Coach / Vent Mode chat |

There are also two formula-based scores, with no ML involved:
- **Consistency Score (0–100):** Klein habit-strength formula, `HS = HS − HS·0.10 + (1−HS)·logged·0.20`. It **never resets to zero**; a missed day only lowers it a little.
- **Resistency Score (0–100):** days the student resisted a negative habit ÷ total days tracked × 100.

Tagline: *"LifeFriction. Focus on Progress, Not Perfection."*

## 2. User flow

```
Landing → Sign up → Onboarding (intro → Q1 → Q2 → Q3 → Analyzing → Ready → Promise)
       → Daily Check-in → Dashboard (Today)
Returning user: Log in → Daily Check-in ("Welcome Back") → Dashboard
Main navigation: Today · Habits · Forecast · AI Coach · Settings
```

## 3. Pages

| Route | Page | Contents | Scope ref |
|---|---|---|---|
| `/` | Landing | Pitch, Diagnose/Predict/Prescribe, CTA | — |
| `/signup`, `/login`, `/forgot-password` | Auth (Firebase) | Name, email, password + confirm; email verification; reset link | 7.1, FR-01..03 |
| `/onboarding` | Get to know you | Behavior type (multi), friction factors (multi), main goals (multi; presets + custom typed goals become cards), "Analyzing you…", "Your system is ready", "A Small Promise to Yourself" | 7.1 FE-1..3 |
| `/check-in` | Daily log | Stress L/M/H · Workload Light/Moderate/Heavy · Mood Good/Neutral/Low · Progress Nothing/Partial/Most · Sleep slider | 7.2 |
| `/dashboard` | Today | Greeting, Productivity & Focus level cards, friction type, today's intervention, Consistency & Resistency gauges, suggestion, 7-day trend (toggle productivity/focus), top driver/affector, best time of day, insights | 7.3, 7.7 FE-1, FE-3 |
| `/habits` | Behavior Impact Engine | 5 positive + 5 negative habits, add (+) / remove (−), daily tick, AI insight, Resistency | 7.8 |
| `/forecast` | Next Day Predictions | Next-day Productivity/Focus, % rings (productivity, focus, consistency, resistance), weekly forecast, why + early warnings, mini AI Coach chat | 7.4, 7.7 FE-2 |
| `/progress` | Your Progress | Weekly report (week by week), Consistency Score over 30/90 days, check-in history with the student's own ratings | 7.7 FE-4, 7.8 FE-4 |
| `/coach` | AI Coach | **Vent Mode** chat (Coach tab commented out for now), friction context, medical disclaimer | 7.6 |
| `/settings` | General Settings | Account, update login, language, nudges on/off, about, terms, privacy, log out | — |

**Still missing (for later):** the "best study time / task difficulty" recommendation (7.5 FE-6) beyond the dashboard suggestion.

## 4. API contract (implemented in backend)

FastAPI in [`../backend`](../backend/README.md), with data in Firestore, deployed at https://lifefriction-api.onrender.com. The authoritative shapes are the live OpenAPI docs at `https://lifefriction-api.onrender.com/api/docs` and [`../backend/API-INTEGRATION.md`](../backend/API-INTEGRATION.md). Every page is wired to these endpoints through `src/lib/api.ts`.

- **Login is Firebase Auth in the browser** (`src/lib/auth.ts`): sign-up, verification email, login, reset and logout. There are no register or login endpoints on the API.
- Every API call sends `Authorization: Bearer <await user.getIdToken()>` and, once, `X-Timezone`. Unverified emails get 403.
- JSON is snake_case; convert it in `src/lib/api.ts` only.
- Errors are always `{code, message, errors?, request_id}`, and `message` is ready to show to the user.

| Method & path | Request | Response |
|---|---|---|
| `GET /api/auth/me` | — | profile (created on first call) + `next: "onboarding"\|"check_in"\|"dashboard"` |
| `PATCH /api/auth/me` | `{full_name, timezone, language, notifications_enabled, retraining_consent}` | `user` |
| `POST /api/auth/delete-account` | — (re-authenticate with the password just before) | `{message}` |
| `GET/PUT /api/profile` | `{behavior_types[≤2], friction_factors[], other_factor, goals[], commitment_accepted}` | `profile` |
| `POST /api/logs/daily` | `{sleep_hours (4–10, 0.5 steps), stress, workload, mood, progress}` | the dashboard object (below) |
| `GET /api/logs/today` | — | today's log or `null` (prefill for editing) |
| `GET /api/dashboard/current` | — | `{consistency, resistency, has_log_today, last_log, analysis:{status, message, productivity:{level,pct,probs}, focus, friction:{label,confidence,probs}, explanations:{productivity:{top_driver,top_affector,ranked}, focus}, procrastination:{risk,signals,banner}, warnings[], intervention:{id,title,message,vent_mode}, suggestion}, trend_7d:{available,points[]}, time_of_day:{available,buckets[],best_bucket}, patterns}` |
| `GET /api/dashboard/forecast` | — | `{available, message, productivity, focus, consistency, resistency, warnings[], explanations}` (needs 3 or more logs) |
| `GET /api/reports/weekly?week_start=` | — | weekly summary (FR-23) |
| `GET /api/habits` | — | `{positive[], negative[], resistency, ai_insight}` |
| `GET /api/habits/catalogue`, `POST /api/habits` | `{habit_id}` = catalogue code, e.g. `"late_phone"` | habits |
| `DELETE /api/habits/{code}` | — | habits (deactivates; history kept) |
| `PUT /api/habits/{code}/check` | `{status: "done"\|"resisted"\|"fell"\|null}` | habits |
| `POST /api/interventions/{date}/acted` | `{acted_on}` (id = the log date `YYYY-MM-DD`) | `204` |
| `POST /api/coach/messages` | `{message, mode:"vent"\|"coach"}` | `{user_message, reply, emotion, crisis, disclaimer, helpline}` |
| `GET/DELETE /api/coach/messages` | — | history / `204` |
| `GET /api/notifications`, `POST /api/notifications/read` | `{ids[]}` | list / `204` |
| `GET /api/scores/consistency?days=`, `GET /api/scores/resistency` | — | `[{date, score}]` / `{resistency}` |
| `GET /api/coach/disclaimer`, `GET /api/health` (no login) | — | `{disclaimer}` / `{status, models}` |

**Rules the frontend follows with the real API** (all handled since the integration, 2026-12-04):
- The sleep slider is 4–10 h in 0.5 steps (SRS FR-07).
- Onboarding allows at most 2 behavior types (BR-07). Option ids are sent as-is (`distracted`, `low-motivation`, …).
- Habits come from an approved catalogue (no free-text habits). A negative tick is `resisted` or `fell`; an unticked habit is "not recorded".
- Productivity and focus come as `level` plus `pct`, where `pct` is derived from the class probabilities (FR-16). Colour by `level`.
- Friction is always one of the 4 classes when models are available. There is no "None" class (SRS FR-12).
- The Consistency Score uses the SRS parameters (HDP 0.025, HGP 0.15, start 0) and is computed by the backend.
- The forecast has no fake 7-day series; it is the next day only (FR-16).

## 5. Decisions & open questions

**Decided (client, 2026-09-28):**
- ✅ **Notifications:** yes, they will be included (alerts/nudges behind the bell icon).
- ✅ **Vent Mode:** not a separate page. It lives inside the AI Coach page. For now **only Vent Mode is shown**; the "Coach" tab is commented out.
- ✅ **Negative habit tick** means *"I resisted it"*.
- ✅ **Onboarding goals:** the user can select **multiple** goals and add their own typed goal, which appears as a card.

**Still open:**
1. Should the **daily check-in be forced** before the dashboard, or skippable (current UI allows skipping and shows a reminder banner)?
2. Final **list of 10 habits** (5+5) from the student survey?
3. **Languages:** English only, or English + Urdu?
4. **Weekly report:** a separate page or a section on the dashboard?
5. **Sign-up email:** any email is accepted right now. Should it be restricted, e.g. to `.edu.pk`?
