# CLAUDE.md

Guidance for AI coding agents working in this repo. Read [PROJECT-BRIEF.md](PROJECT-BRIEF.md) for the product spec and [TODO.md](TODO.md) for outstanding work.

## Project in one paragraph

LifeFriction is a student productivity web app (Final Year Project). The student does a 5-second daily check-in covering sleep hours, stress, workload, mood and work progress. The backend then diagnoses a **friction type** (XGBoost), predicts **productivity and focus levels** (2× Random Forest), explains them with SHAP (**top driver / top affector**), and picks an **intervention** (a JITAI rule engine) or opens **Vent Mode**, a GPT-4 + RAG chat. This folder is the **Next.js frontend**. **Login, sign-up and password reset use Firebase Auth, and every page is wired to the FastAPI backend** (hosted at `NEXT_PUBLIC_API_URL`; live docs at `<API>/api/docs`). There is no demo data any more: all app data comes from the API.

## Commands

```bash
npm run dev            # dev server, http://localhost:3000 (needs .env.local, see .env.example)
npm run lint           # ESLint (must pass)
npm test               # Vitest unit + screen tests (must pass)
npm run test:emulator  # real Firebase Auth integration tests (start emulators first, see below)
npm run build          # production build + type check (must pass before you say you're done)
```

Local Firebase: from this folder (it has `firebase.json`) run `firebase emulators:start --only auth,firestore`, and use the emulator block in `.env.example`. Verification and reset emails aren't sent by the emulator; open the links from the emulator UI at http://127.0.0.1:4000/auth.

## Auth (Firebase)

- `src/lib/firebase.ts` sets up the client (Auth only, no Firestore in the browser). `src/lib/auth.ts` has `signUp` / `signIn` / `resendVerification` / `requestPasswordReset` / `logOut`. Every failure becomes an `AuthError` whose message is the exact SRS text from `src/lib/messages.ts`, via `src/lib/authErrors.ts`. Never show raw Firebase messages.
- Validation lives in `src/lib/validation.ts` (pure, unit-tested). Forms use `noValidate`, and errors appear through `<Field error>` (red outline plus message, UI-5) and `<FormAlert>`.
- After a successful Firebase login the login form calls `GET /api/auth/me` (which creates the profile on first use and returns `next`: `onboarding | check_in | dashboard`), then sets the session cookie that `proxy.ts` checks.
- Unverified accounts can't log in (FR-01). After sign-up the user is signed out until they verify.
- Test cases are listed in `TEST-CASES.md` in the team repo (corefinitytech/life-friction-fyp). Keep them in step with `src/components/auth-screens.test.tsx`.

## Stack notes

- **Next.js 16 App Router, React 19, React Compiler enabled** (`next.config.ts`). Next 16 has breaking changes compared with older versions (for example, `params` and `searchParams` are Promises in server components, and `middleware` is now `proxy`). When unsure about an API, read the bundled docs in `node_modules/next/dist/docs/` rather than relying on memory.
- `useSearchParams()` in a client page must be wrapped in `<Suspense>` or the static build fails (see `src/app/(app)/coach/page.tsx`).
- **Tailwind CSS 4**, configured in CSS rather than `tailwind.config`. Theme tokens are in `src/app/globals.css` (`@theme`):
  - `brand-50…700`: primary blue
  - `navy-700…900`: dark blue (nav pills, active cards)
  - `canvas`: page background
  - `ink`: body text
  - `muted`: secondary text

  Use these tokens and don't hard-code new hex colors.
- Icons come from **lucide-react** only. Decorative icons get `aria-hidden`.
- Charts use **ApexCharts** (`react-apexcharts`, the chart library of the Minimal kit), loaded client-only. Use `TrendChart`, `Gauge` and `RadialScore` from `src/components/charts.tsx`, or `Chart` / `ChartLegends` from `src/components/chart/chart.tsx` with `chartOptions()` from `src/components/chart/options.ts` (the kit's shared defaults and the `CHART` color tokens) for new charts. Don't hand-draw SVG charts.
- Font: Manrope via `next/font` (`--font-app`, set in `src/app/layout.tsx`).

## Architecture

```
src/app/                       routes
  (app)/layout.tsx             <AppShell>: auth/onboarding guard, header nav (desktop), bottom nav (mobile)
  (app)/progress/page.tsx      weekly report, 30/90-day consistency chart, check-in history
  onboarding/page.tsx          one client component, `step` state 0–6; `?edit=1` = edit answers from Settings (options in components/profileOptions.ts)
src/components/                shared UI (ui.tsx has Button, ButtonLink, Card, PageTitle, Field, FormAlert); LoginForm.tsx
src/lib/firebase.ts, auth.ts   Firebase Auth client + auth actions (real)
src/lib/validation.ts, messages.ts, authErrors.ts   form validation, SRS messages, Firebase error mapping
src/lib/api.ts                 typed fetch client for every endpoint (Firebase ID token + X-Timezone, one 401 retry, snake_case<->camelCase, ApiError with a user-safe message)
src/lib/normalize.ts           coerces the loosely-typed dashboard / forecast JSON into the view models in types/
src/lib/query.ts               tiny shared cache: useQuery("dashboard"), setQueryData(), invalidate(), clearQueries()
src/lib/chat.ts                AI Coach send-state (pending message, typing, crisis helpline); survives navigation
src/proxy.ts                   route protection (redirects to /login without the session cookie; add new app routes to its matcher)
src/lib/session.ts             session cookie helpers (set after Firebase login; optimistic check for proxy.ts)
src/types/index.ts             domain types
```

- **Reading data:** `const { data, error, loading, reload } = useQuery("dashboard")`. Show `<Loading />` while `data` is undefined and `<ErrorCard />` on error. Call hooks before any early return. Add new queries to the `QUERIES` map in `query.ts`.
- **Writing data:** call the function in `api.ts`, then `setQueryData(name, response)` (when the response is the new state) or `invalidate(...names)`. Never call `fetch` directly, and never show raw errors: `ApiError.message` is already user-friendly.
- **Derived values** (levels, scores, friction, drivers) come from the API; pages don't compute ML-like values.
- The dashboard / forecast / report endpoints are documented only as free-form JSON, so `normalize.ts` reads them defensively. The real shapes are in the backend repo's `API-INTEGRATION.md` §5 and `app/services/insights.py` (https://github.com/afiaeman6677-lang/life-friction-backend); when they differ, fix `normalize.ts` (with a test in `api.test.ts` using the backend's exact field names), not the pages.
- Every endpoint in the OpenAPI spec is wired. `/progress` uses the weekly report, consistency history and log history; Settings uses `GET /profile` and links to `/onboarding?edit=1`. `GET /health` and `GET /coach/disclaimer` need no login (`publicGet`).
- `PATCH /auth/me` returns `UserOut`, which has no `next`: apply it with `mergeMe()` from `query.ts`, never `setQueryData("me", …)`.
- Log in as a verified account, and make sure the backend's CORS allows the frontend origin.

## Domain rules (keep the UI consistent with these)

- **Level colors** live in `components/LevelCard.tsx` (`LEVEL_COLOR`, `LEVEL_STROKE`, `LEVEL_GRADIENT`, `LEVEL_ON_COLOR`): High navy→blue, Medium `#ADD9E6` (light, so text on it is navy, never white), Low dark→bright red. Reuse them; don't hard-code level colors.
- **Levels:** `Low | Medium | High`. Score bands: 0–40 Low, 41–70 Medium, 71–100 High.
- **Friction types:** `Fatigue | Distraction | Low Motivation | Cognitive Overload` (plus `None` in the UI).
- **Check-in options** (exact labels):
  - Stress: `Low/Medium/High`
  - Workload: `Light/Moderate/Heavy`
  - Mood: `Good/Neutral/Low`
  - Progress: `Nothing started/Partially done/Most tasks done`
  - Sleep: 4–10 hrs slider in 0.5 steps (the API rejects anything else, FR-07)
- **Consistency Score:** computed by the backend (Klein habit strength, BR-05) and shown as-is (0–100). It never resets to zero, and the UI must never use streak or punishment language.
- **Resistency Score:** computed by the backend (resisted ÷ (resisted + fell) × 100). `null` means "not enough data yet", never show it as 0.
- **Habits:** at most 5 positive and 5 negative (`MAX_HABITS_PER_KIND`).
- **JITAI rules:**
  - Fatigue + Low productivity → reduce workload
  - Distraction → focus technique (20–25 min session)
  - Low Motivation, or 3+ low-mood days → Vent Mode
  - Cognitive Overload → task breakdown
- **AI Coach page shows only Vent Mode** (client decision). The Coach tab is commented out in `src/app/(app)/coach/page.tsx`, so don't delete that code.
- **Negative habit tick = "resisted"** (confirmed). Onboarding goals are an array (`Profile.goals`): multiple presets and custom typed goals.
- **`position: fixed` inside a page won't stick to the screen.** Pages use `animate-fade-up` (a transform animation), which pins fixed children to the page. Render floating UI through `createPortal(..., document.body)` (see `components/CoachWidget.tsx`).
- **Tailwind classes must be written out in full.** Never build class names dynamically, e.g. `` `border-${c}-200` `` or `.replace("300","200")`, because Tailwind won't generate them. Use a lookup map of literal strings.
- **Vent Mode / AI Coach** must always show the disclaimer that it is not a replacement for a psychologist or therapy.
- **Tone:** supportive and non-judgemental ("Focus on Progress, Not Perfection").

## Design source

The UI follows the team's prototypes in `docs/prototypesss.docx` (15 screens) and the mockups in `docs/SCOPE-DOCUMENT-FYP-final-last.pdf` §14. `docs/` lives only in the private team repo and is git-ignored here, because this repo is public. Visual language: soft blue canvas, white rounded cards (`rounded-2xl`, `border-brand-100`), navy pill navigation, leaf and blob decorations (`<Decor />`). (A flatter sidebar redesign was tried on 2026-12-08 and rolled back at the client's request; only its Habits page and the ApexCharts charts were kept.)

## Rules for agents

- Don't modify or delete files in `docs/`. They are the team's original documents.
- Don't add new dependencies without a clear reason. Prefer the existing components.
- Keep pages responsive: 16px side gutters, no horizontal scroll at 390px width, and bottom nav clearance (`pb-28`) on mobile.
- Before finishing, run `npm run lint` and `npm run build`, and report any failures honestly.
- Update [TODO.md](TODO.md) when you complete or discover work.
