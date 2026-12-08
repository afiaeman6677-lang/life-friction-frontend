# TODO

Tick items off as they're done.

## 1. Backend integration (FastAPI backend in `../backend`)

The backend is deployed at https://lifefriction-api.onrender.com (docs: `/api/docs`). Contract: [PROJECT-BRIEF.md § 4](PROJECT-BRIEF.md#4-api-contract-implemented-in-backend) and [`../backend/API-INTEGRATION.md`](../backend/API-INTEGRATION.md).

### Done (2026-12-08): every endpoint in the OpenAPI spec is wired
- [x] Compared `api.ts` with the live OpenAPI spec and the backend source (`insights.py`, `app_routes.py`): added `GET /scores/consistency`, `GET /scores/resistency`, `GET /coach/disclaimer` (public), `GET /health` (public, pinged from the login screen to wake the server); timeout raised to 90 s
- [x] New `/progress` page: weekly report with week navigation (`GET /reports/weekly?week_start=`), 30/90-day Consistency chart (`GET /scores/consistency`), check-in history with the student's own ratings (`GET /logs`). Linked from the dashboard's Consistency card
- [x] Settings shows the onboarding answers (`GET /profile`); `/onboarding?edit=1` edits them (prefilled, saves with `PUT /profile`). Goals capped at 5 (API limit)
- [x] Fixed: `PATCH /auth/me` returns `UserOut` (no `next`); it is now merged into `me` (`mergeMe`) instead of replacing it
- [x] Fixed: intervention "I tried this" uses `intervention.id` and shows the stored `acted_on`, so the answer survives a reload
- [x] Dashboard/forecast now read every backend field: `no_log_message`, explanation `message`, `trend_7d` / `time_of_day` messages, bucket `enough`, procrastination `risk`; forecast shows tomorrow's friction, procrastination risk and date
- [x] AI Coach shows the server disclaimer (built-in copy as fallback); chat input capped at the API's 1000 characters

### Done (2026-12-08): retraining labels for the closed test
- [x] Check-in shows an optional "How did yesterday go?" card (productivity, focus, what got in the way) when yesterday was logged: `GET /api/logs/outcome-prompt`, answers sent as `yesterday` in `POST /api/logs/daily`. Tap a chip again to clear it. Hints to turn on "Help improve predictions" in Settings when consent is off.

### Done (2026-12-04): every page is wired to the API
- [x] `src/lib/api.ts` (token + `X-Timezone`, one 401 retry, typed errors, snake_case to camelCase), `query.ts` cache, `normalize.ts` for the free-form dashboard/forecast JSON
- [x] Login -> `GET /api/auth/me` and routes by `next`; onboarding -> `PUT /api/profile` (max 2 behavior types); check-in -> `POST /api/logs/daily` (sleep 4-10 h) with prefill from `GET /api/logs/today`
- [x] Dashboard, Forecast, Habits (catalogue pick-list, done/resisted/fell), AI Coach (history, crisis helpline, clear chat), notifications bell, Settings (profile, preferences, real password change, delete account)
- [x] Demo store, engine, coach and notification stubs deleted
- [x] Real Firebase web config in `.env.local`; Email/Password enabled in the Firebase console
- [x] Set `NEXT_PUBLIC_API_URL` in `.env.local` (added 2026-12-08; each teammate's own `.env.local` needs it too)
- [ ] Add the deployed frontend URL to the backend's `CORS_ORIGINS` on Render (localhost:3000 is allowed)
- [x] `normalize.ts` checked against the backend's real dashboard shape (2026-12-07): fixed `time_of_day` (`avg_productivity`) and `patterns` (`items[]`), with a test
- [ ] Optional: replace the optimistic `lf_session` cookie with a server-verified Firebase session cookie

## 2. Features in the scope doc not built yet

- [x] **Weekly report & improvement tracking** (7.7 FE-4): `/progress` page (confirm with the team that a separate page is what they want)
- [x] **Notifications / risk alerts** (7.5 FE-4), confirmed by client: in-app list behind the bell with an unread badge (from `GET /api/notifications`)
- [ ] Browser push notifications / daily check-in reminder at a set time (optional)
- [ ] **Optimal study time & task difficulty recommendation** (7.5 FE-6)
- [x] **Behavioral improvement over time** (7.8 FE-4): 30/90-day Consistency chart on `/progress`
- [x] Progress is in the main navigation (sidebar + bottom bar); Settings moved to the sidebar footer / header avatar
- [ ] Habit-specific AI insight on the Habits page (currently static text)
- [x] Forgot password / reset password flow (`/forgot-password`; Firebase sends the email and hosts the reset page)
- [ ] Real Terms of Service & Privacy Policy content
- [ ] Urdu translation (if the team confirms it)

## 3. Open questions (block some UI decisions)

See [PROJECT-BRIEF.md § 5](PROJECT-BRIEF.md#5-open-questions-for-the-team). The main ones:
- [x] Negative habit tick = "resisted" (confirmed)
- [x] Vent Mode lives inside AI Coach; only Vent Mode is shown for now (confirmed)
- [ ] Is the daily check-in mandatory before the dashboard?
- [ ] Final list of 10 habits from the student survey
- [ ] Restrict sign-up email to a domain (e.g. `.edu.pk`)? Currently any valid email works

## Client feedback log

- 2026-09-28: onboarding step 1 last row centered; step 2 card borders fixed; step 3 multi-select goals + custom goal cards; AI Coach shows only Vent Mode (Coach tab commented out)
- 2026-09-28: Habits: add (+) and remove (−) both moved into each column's header bar; − toggles a remove mode with a Remove button on each habit
- 2026-09-28: Dashboard: trend graph moved directly under the Productivity/Focus cards with a "Tap a card…" hint and per-card badges; cards colored by level (High navy→blue gradient, Medium grey gradient, Low dark→bright red gradient) on Dashboard and Forecast; graph line and points use the same level colors, with a legend
- 2026-09-28: Forecast mini chat now sends the message and opens the AI Coach page (reply appears there); bell icon opens a notifications panel with a red unread badge; new "Check-in / Edit check-in" button in the navbar; check-in page got Back to dashboard and Clear answers
- 2026-09-28: Settings: cards restyled like dashboard cards (white, light brand border), rows equal height without stretching the other card, on/off switch for alerts, custom language dropdown
- Forecast (mobile/tablet): AI Coach Chat card replaced by a floating chat button that opens the card as a popup; desktop keeps the side card; sending still opens the AI Coach page
- Protected routes (server-side proxy, login returns to the requested page, session ends when the browser closes); Forecast: "Ask your AI Coach" hint (mobile speech bubble, desktop caption), overview rings use level colors with a count-up animation on scroll, weekly Focus bars grey → navy (theme color); font changed to Manrope
- 2026-12-08: "Too fancy": dashboard rebuilt as flat white cards (reference: clean admin dashboard). White sidebar navigation on desktop, no gradient hero / glass / background blobs in the app, level colors only as pills and bars, Productivity/Focus switch is a toggle on the chart, calmer check-in reminder. Level cards on Forecast follow the same style
- 2026-12-08: Habits page redesigned (white columns with teal/red accents, Done/Missed and Resisted/Slipped controls, "Today x of y" bar, Resistency card). Charts "looked AI generated": replaced the hand-drawn SVG charts with ApexCharts from the Minimal kit (trend area charts, radial scores, stacked probability bar on Forecast)
- 2026-12-08: Client preferred the previous design: the flat sidebar redesign (dashboard, app shell, Settings, AI Coach, Progress, level cards) was rolled back. Kept: the new Habits page and the ApexCharts charts (trend charts, dashboard gauges, forecast radial scores and probability bar)
- 2026-12-08: "Too many colors" on the dashboard top: greeting banner is now a white card with navy text (no gradient/orbs), and the Productivity/Focus level cards (also used on Forecast) are white with a level-colored dot and thin score bar; selected card has a blue outline
- 2026-12-08: Client: (1) account creation loaded for over a minute: the backend is on Render's free plan (sleeps after 15 min, ~1 min cold start). Sign-up, onboarding and check-in now ping /health early and show a "waking up the server" hint after a few seconds; the real fix is a paid Render plan or an uptime pinger on /api/health. (2) Habits: students can write their own positive/negative habits (frontend done; needs the backend patch `POST /habits {name, kind}` deployed). (3) Forecast "Check in" link looked like going back to onboarding: the not-ready card now shows check-in progress and only offers the check-in when today's isn't done
- 2026-12-08: Settings and AI Coach use the full width like the dashboard (no narrow centred column). Settings: two columns (Account, Preferences, About | Your Profile), Log out in the page header, Delete account as a row under Account. AI Coach: chat fills the screen height and scrolls inside; side column with today's context, tap-to-send starter questions, Clear chat and the disclaimer. Page titles everywhere are left-aligned like the dashboard greeting
- Medium level color grey → #ADD9E6 (cards, rings, badges, legend; navy text on it; deeper #5FA9C4 for thin graph lines); Forecast ring badges aligned; Dashboard Resistency gauge uses the Consistency colors, both gauges count up when scrolled into view

## 4. Quality & polish

- [ ] Dark mode (tokens are centralised in `globals.css`, so this is mostly adding a dark palette)
- [ ] Accessibility pass: keyboard navigation through onboarding cards, screen-reader labels on charts
- [ ] Usability testing of the check-in loop (scope WBS 6.1): target is under 10 seconds
- [ ] Component tests (Vitest + Testing Library) for check-in and habits
- [ ] Deploy a preview (e.g. Vercel) for client demos
