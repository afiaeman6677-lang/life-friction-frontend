# LifeFriction — Web App 

> *Focus on Progress, Not Perfection.*

LifeFriction is a Final Year Project (BS Data Science, Air University) for university students. It's an AI-powered behavioral coach that works out **why** a student is struggling, not just what they missed. Each day the student gives a 5-second check-in (sleep, stress, mood, workload, progress). The system then:

1. **Diagnoses** the friction type: Fatigue, Distraction, Low Motivation or Cognitive Overload (XGBoost).
2. **Predicts** Low / Medium / High productivity and focus, and explains why (2× Random Forest + SHAP).
3. **Prescribes** the right micro-action at the right time (a JITAI rule engine), or opens **Vent Mode**, a GPT-4 + RAG coaching chat.

It also tracks a **Consistency Score**, a habit-strength score that never resets to zero, and a **Resistency Score**, which measures how often the student avoids negative habits.

This folder contains the **frontend** (Next.js). The backend (FastAPI + Firestore + ML models) is a separate repo (https://github.com/afiaeman6677-lang/life-friction-backend) and deployed at https://lifefriction-api.onrender.com (live docs: `/api/docs`).

| Doc | What's in it |
|---|---|
| [PROJECT-BRIEF.md](PROJECT-BRIEF.md) | Concise spec: user flow, every page, proposed API contract, open questions |
| [TODO.md](TODO.md) | What's left: API integration points, missing features, polish |
| [CLAUDE.md](CLAUDE.md) | Guide for AI coding agents (and a quick reference for humans) |
| `docs/` | Original team documents (scope doc, prototypes, literature reviews). Kept in the private team repo only; git-ignored here |

## Tech stack

- Next.js 16 (App Router) · React 19 · TypeScript
- Tailwind CSS 4 (theme tokens in `src/app/globals.css`)
- lucide-react icons
- No chart library: charts are small hand-written SVG components

## Getting started

```bash
npm install
cp .env.example .env.local   # Firebase web config + NEXT_PUBLIC_API_URL (or the emulator block for local dev)
npm run dev                  # http://localhost:3000
npm run lint
npm test                     # unit + screen tests (Vitest)
npm run test:emulator        # real Firebase Auth tests (first, in this folder: firebase emulators:start --only auth,firestore)
npm run build                # production build — run before pushing
```

Login, sign-up, email verification and password reset use **Firebase Auth**. Test cases with their results are in `TEST-CASES.md` in the team repo.

Requires Node.js 20.9+.

## How the app gets its data

Every page reads and writes through the backend API (`NEXT_PUBLIC_API_URL`). There is no demo data:
predictions, friction, scores, interventions and AI Coach replies all come from the backend.

- `src/lib/api.ts` sends the Firebase ID token and `X-Timezone` with every call and turns errors into user-friendly messages.
- `src/lib/normalize.ts` converts the dashboard / forecast JSON into the shapes the pages use.
- A new account starts empty, so charts and insights fill in as the student checks in over several days.
- The hosted API sleeps after 15 min idle; the first request after that can take about a minute.
- The backend must allow the frontend's address in its `CORS_ORIGINS` setting.

**Client demo path:** Get started → sign up → onboarding (7 screens) → daily check-in → Today → Habits → Forecast → AI Coach → Settings.

## Pages

| Route | Page |
|---|---|
| `/` | Landing |
| `/signup`, `/login` | Auth |
| `/onboarding` | Get-to-know-you flow (behavior type, friction factors, goal, analyzing, ready, promise) |
| `/check-in` | Daily 5-second log |
| `/dashboard` | Today: current productivity, focus, friction, intervention, scores, 7-day trend |
| `/habits` | 5 positive + 5 negative habits, Resistency |
| `/forecast` | Next-day predictions, likely friction, early warnings |
| `/progress` | Weekly report, Consistency Score over 30/90 days, check-in history |
| `/coach` | AI Coach chat with Vent Mode |
| `/settings` | Account, preferences, about |

## Project structure

```
src/
  app/
    page.tsx               landing
    login/ signup/         auth pages
    onboarding/            multi-step onboarding (single client component)
    check-in/              daily log form
    (app)/                 route group: pages that share the main nav
      layout.tsx           wraps pages in <AppShell> (auth guard + nav)
      dashboard/ habits/ forecast/ coach/ settings/
    globals.css            Tailwind theme tokens (brand, navy, canvas, ink, muted)
  components/              AppShell, charts (TrendChart, Gauge, Ring), ChatPanel, LevelCard, ui (Button, Card...)
  lib/
    api.ts                 typed client for every backend endpoint (token, timezone, errors, case conversion)
    normalize.ts           dashboard / forecast JSON -> page view models
    query.ts               small shared cache (useQuery, invalidate)
    chat.ts                AI Coach send state (typing, crisis helpline)
    auth.ts, firebase.ts   Firebase Auth
  types/index.ts           shared types (DailyLog, Habit, Profile, ...)
```

## Team workflow

- **Frontend:** pages, components and UI state in this repo.
- **Backend / API:** FastAPI in its own repo (https://github.com/afiaeman6677-lang/life-friction-backend). The JSON shapes are in [API-INTEGRATION.md](https://github.com/afiaeman6677-lang/life-friction-backend/blob/main/API-INTEGRATION.md), [PROJECT-BRIEF.md § API contract](PROJECT-BRIEF.md#4-api-contract-implemented-in-backend) and the live OpenAPI docs.
- Run `npm run lint && npm run build` before every push.
