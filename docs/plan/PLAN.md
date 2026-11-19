# Execution plan

Everything that is left, as work packages (WP) in the order to build them. Each WP is one branch and one PR
(big ones are split into the PRs listed). Findings (B/S/G…) are in [AUDIT.md](AUDIT.md), decisions (D…) in
[DECISIONS.md](DECISIONS.md), the AI design in [AI_ASSISTANT.md](AI_ASSISTANT.md), the redesign in
[UX_REDESIGN.md](UX_REDESIGN.md). Status of every WP is tracked in [README.md](README.md).

---

## 0. How every work package is done

### 0.1 Before starting

1. `git checkout master && git pull`, then `git checkout -b <branch from the WP>`.
2. Read the WP, the findings and decisions it cites, and the code it touches (surrounding code first; write
   like it). Read `.agents/AGENTS.md` and `.agents/DESIGN.md` (local, git-ignored) once per session.
3. Check that the WP's assumptions still hold (line numbers move; another WP may have changed things).

### 0.2 While building

- Layers as in the codebase: thin controller → service (logic, transactions) → repository. DTOs, never
  entities, through the API. Every endpoint touching user data checks ownership (student = self from the
  token, advisor = `AdvisorService.checkAdvisee`).
- Schema only through **new** Flyway migrations (next free `V__` number), additive and compatible with the
  previous release, because the deploy rolls back images, not the database.
- New logic gets a test next to it (JUnit 5 + Mockito like `backend/src/test/...`; Vitest on the frontend after
  WP-1.4).
- Frontend: skeleton loading, empty and error states on every data view; typed API calls through
  `frontend/src/service/*`; no hard-coded URLs; phone width works.
- New configuration always has a **safe default** that keeps production working unchanged: the production
  `docker-compose.yaml` and `.env` live only on the server and are changed by the owner, not by the agent.
- Production limits: backend heap `-Xmx256m`, 1.9 GB RAM shared with other apps. No in-memory caches of whole
  tables, stream large lists, keep SSE emitters light.
- Small commits, Conventional Commits in English, no AI attribution.

### 0.3 Definition of done (self-review gate before merging)

1. `cd backend && mvn test` green (the Testcontainers integration test needs Docker running).
2. `cd frontend && npm run lint && npm run build && npm test` green.
3. Run the app locally (`docker compose -f docker-compose.db.yaml up -d`, backend `mvn spring-boot:run`,
   frontend `npm run dev`; or the `run` skill) and check the change in a browser (wmux browser panel if
   `wmux ping` answers). For student data locally use `APP_DEMO_ENABLED=true` with a local password.
   Screenshot desktop and 375 px, light and dark, for UI changes.
4. Run the `code-review` skill on the branch diff (level `medium`; `high` for WP-1.1, WP-2.1, WP-4.1, WP-5.1),
   and `security-review` for auth, AI and notification work. Fix what is real.
5. Acceptance checks of the WP pass (listed per WP, mapped to the xlsx QA scenarios where they exist).
6. Docs updated in the same PR: README API table/config, `sprints/ROADMAP.md` story status, this plan's
   status table in `docs/plan/README.md`, and a new decision in DECISIONS.md if one was taken.
7. No secrets, no `.env`, no prompts/answers or personal data in logs.

### 0.4 Production release gate (merge = deploy)

Merging to `master` deploys to production for real students and advisors. Merge **only** when every answer
below is yes; otherwise leave the PR open, write what is missing, and mark the package Blocked or continue on
it.

1. **Complete:** the work package's scope and acceptance checks are done, or the unfinished part is invisible to
   users (behind a flag that is off by default).
2. **Green:** CI passed on the PR's latest commit, and 0.3 (tests, local run, browser check, code review,
   security review where it applies) is complete with every real finding fixed.
3. **Safe data:** migrations are additive and backward compatible, and were applied successfully to a local
   database restored from a **schema-only** dump of production
   (`ssh … 'docker compose exec -T spms-postgres pg_dump --schema-only …'`, read-only, no data copied).
4. **Safe config:** production starts with its current `.env` unchanged (new settings have safe defaults). If
   the change needs a new `.env` line, the PR says so, the owner adds it first, and only then is it merged.
5. **No regression for users:** the existing pages and flows the change touches still work (checked locally),
   the API stays compatible with the frontend being deployed in the same release, and no secrets or personal data
   appear in logs, responses or the bundle.
6. **Reversible:** if it goes wrong, reverting the merge commit is enough (no irreversible data change).
7. **Timing:** no merges during the defense freeze (from 09.12.26 only fixes for real bugs) and not while
   another deploy is running.

After merging:
- Watch the deploy job until it finishes (`gh run watch`).
- Smoke-check production: `https://spms.alimberdi.tech` loads, `/api/v1/actuator/health` is 200 (after WP-1.1),
  the demo student's pages affected by the change work, the browser console has no new errors, and the backend
  log has no new errors (`ssh ec2-13-50-93-241.eu-north-1.compute.amazonaws.com 'cd ~/projects/spms && docker
  compose logs --since 10m spms-backend | grep -E "ERROR|Exception" | tail -20'`, read-only).
- If production is broken: immediately open and merge a revert PR of the merge commit (`git revert -m 1`),
  confirm production is healthy again, tell the owner (Telegram), then fix on a new branch. Never leave
  production broken while debugging.
- Update the status table, then start the next WP from fresh `master`.
- When a phase is done, or when blocked on the owner, send a Telegram message
  (`bash ~/.ai-notify/notify.sh "Claude Code" "<title>" "<details>"`, no secrets or personal data).

### 0.5 When to stop and ask the owner

Owner decisions still marked "Owner" in DECISIONS.md (D17 OpenAPI) when the work actually needs the answer; any
change to production `.env`/compose/host nginx (say exactly which lines; the owner edits); checks that need a
real SDU student session (the owner signs in himself, see WP-6.4; never ask for SDU passwords); deleting data on
production. Everything else: decide, record the decision, continue.

---

## Phase 1. Foundation and fixes

### WP-1.1 Error contract, login protection, health check, security headers (D21, S1, S2, S3, S7, B13, D13)

Branches/PRs: `feat/error-codes-login-protection`, `fix/health-check-and-headers`.

Backend:
- First D21: optional `code` and `details` on `ErrorResponse`, `ApiError` in `frontend/src/service/api.ts`
  (existing callers keep working with `message`).
- `LoginAttemptService` (Caffeine): consecutive failures per username, lock for `app.auth.lockout-duration`
  (15m) after `app.auth.max-failed-attempts` (5), reset on success, plus a global cap on failed logins per
  minute. No per-IP limit (client IP is not trustworthy behind the current proxies, D13).
- Locked → 429 with code `ACCOUNT_LOCKED` / `TOO_MANY_ATTEMPTS` and `details.retryAfterSeconds`, same message
  whether or not the user exists. Log lockouts (username), never passwords.
- B13/S7: `/actuator/health` anonymous (`show-details: never`), every other actuator endpoint closed; change
  the deploy probe in `.github/workflows/build-test-push-deploy.yaml` to require HTTP 200 from
  `http://127.0.0.1:8081/api/v1/actuator/health` (keep the existing rollback logic). This is a fix of a broken
  gate, so it is in scope; do it in its own commit and watch the first deploy closely.

Frontend:
- Login shows the lockout message with the remaining minutes.
- `frontend/nginx.conf`: `X-Content-Type-Options nosniff`, `Referrer-Policy strict-origin-when-cross-origin`,
  `X-Frame-Options DENY` + CSP `frame-ancestors 'none'`, `Permissions-Policy` (camera, mic, geolocation off),
  and a CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'self';
  form-action 'self'; frame-ancestors 'none'` (Inter is loaded from Google Fonts in `style/index.css`; self-hosting
  it is also fine and removes the two hosts). Verify the SDU OAuth redirect, Recharts, toasts and anything
  Cloudflare injects still work under it (check the console for CSP errors on prod after the deploy).

Tests: lockout after N failures, reset on success, unknown user gets the same response, global cap, 429
shape with `code`; health endpoint anonymous and 200; other actuator endpoints 401.
Acceptance: US2 deferred test "lock after wrong passwords" passes (with `max-failed-attempts=3` as in the QA
sheet); the site works under CSP with no console errors.

### WP-1.2 Correctness fixes (B1, B2, B5, B10 backend texts)

Branch: `fix/data-display`.

- B2: add `risk_computed_at` to `student_profiles` (migration), set it in `RiskServiceImpl.recalculate`,
  expose it in `StudentSummaryResponse`; the dashboard uses it instead of `riskHistory[0]`.
- B1: course page wording for "grade without final" ("In progress, final grade not issued yet").
- B5: `DemoStudentSimulator` creates the profile with `totalCredits`/`totalEcts` null (`cumulative_gpa` is NOT
  NULL in the schema and stays 0; the UI already hides GPA while credits are null).
- B10: alert texts in `RiskServiceImpl`: integer scores, lower-case level words; the existing alerts stay as
  they are.
Tests: recalculation sets `riskComputedAt`; alert text format; simulator profile has null credits.

### WP-1.3 Real URLs (B3, B4, D11)

Branch: `feat/routing`.

- `react-router-dom` (already installed): a router with one layout per role, the route table from
  UX_REDESIGN.md §2 for the **existing** pages (no redesign yet, same components), role guards, 404 page,
  `/auth/sdu/complete` as a route instead of the `completingSdu` flag.
- Course page: `/student/courses/:lesson?year=&term=`, always carrying the full `{lesson, year, term}` of
  `CourseRef` (term alone is ambiguous); encode the name with `encodeURIComponent` and test names with spaces,
  `/`, `%` and `#`. The backend course endpoint stays query-based. Advisor student: `/advisor/students/:id/:tab?`.
- The SDU completion route must stay single-use (the one-time login code is exchanged once; a refresh of that
  URL must not try again and show an error). Test it.
- Sidebar highlights by route; the course page "back" uses history with Courses as fallback.
- B4: `LinkRow` pattern for clickable rows (focusable link in the first cell).
- nginx already falls back to `index.html` for unknown paths; make sure deep links work after refresh in the
  Docker build.
Tests (after WP-1.4 or with it): guards redirect by role; course URL round-trip encode/decode.
Acceptance: refresh keeps the page; Back/Forward work; a copied course URL opens the same course; keyboard
reaches every row.

### WP-1.4 Frontend test setup (D16)

Branch: `test/frontend-vitest`. Vitest + @testing-library/react + jsdom as dev dependencies; `npm test` runs
Vitest and the existing node script; tests for `utils/format.ts` and the routing helpers. CI already runs
`npm test`.

---

## Phase 2. Finish the user stories (Sprint 6 deadline 27.11.26, Sprint 7 11.12.26)

### WP-2.1 AI foundation + US18 risk insight (G1, B6, D3-D6)

Branches/PRs: `feat/ai-foundation` (gateway, config, boots without key, `/ai/status`, context builder +
renderer + tests), then `feat/us18-ai-insight` (event, async generation, storage, API, panel in the current
advisor detail page).

Follow AI_ASSISTANT.md §1-§2 exactly, including: the release flags and the student privacy note (D4), the AI
executor (D22), `RiskExplanationService` (AI_ASSISTANT §1.3), and the capability check of the model.

First step: reproduce B6 (start the dev profile with `AI_MODEL_API_KEY` and `AI_MODEL_ID` unset; the test
profile sets both, so tests alone prove nothing), then fix it and add a context test with an empty key.

Acceptance = US18 QA scenarios 1-3 + the app starts without an AI key + another advisor gets 403 + the privacy
note is visible to students before the deploy that enables insights. Real-model check: with the owner's model
(O2) generate insights for the demo student at each level and read them for grounding; until O2 is answered,
merge with insights working against the current model and note the quality in the PR.

### WP-2.2 US19 intervention log (G2)

Branch: `feat/us19-interventions`.

- Table `interventions` exists (V3: id, student_id, advisor_id, note, status, outcome, created_at,
  resolved_at). Migration: index `(student_id, created_at DESC)`, index `(advisor_id, status)`, check
  constraint `status IN ('OPEN','RESOLVED')`, `updated_at`. Entity with JPA auditing.
- `InterventionService`: create (note 1..2000 chars) for an **assigned** student; list per student
  (paginated, open first, then newest); list open for the advisor (all students, for the Follow-ups page);
  resolve with an outcome (1..2000 chars) → status RESOLVED, `resolved_at`; only the advisor who is currently
  assigned may write (story constraint "Only the student's advisor can write").
- API: `GET/POST /advisor/students/{id}/interventions`, `PATCH /advisor/interventions/{id}/resolve`,
  `GET /advisor/interventions?status=OPEN`.
- UI now: an Interventions section on the current student detail page (list, add form, resolve dialog); the
  redesign (WP-3.3) moves it into its tab. Add the open count to the advisor roster response (WP-2.4).
  Under the note field: "Notes are visible to you and used by the AI assistant in your chats about this
  student" (AI_ASSISTANT §1.5).
Acceptance: US19 QA 1-3 (saved and listed as open; resolved with outcome and date; another advisor gets 403).

### WP-2.3 Advisor parity (G3, B7)

Branch: `feat/advisor-student-views`.

- Advisor endpoints over the same services, each with `checkAdvisee`: course detail, schedule, absence limits,
  curriculum (transcript and grades exist).
- Course page component reused for advisors at `/advisor/students/:id/courses/:course`.
Acceptance: US11 QA scenario 3 (advisor opens an assigned student's course; unassigned → 403); US16 scenario
3 (stale note) still works.

### WP-2.4 Pagination and search (G4, G5, B9, D14)

Branch: `feat/paging-search`.

- Backend: `Pageable` on `/advisor/students` (with `q`, `level`, `stale` filters and sort `risk|name|lastSync`;
  default risk desc), `/admin/students` (`q`, `advisorId`, `sduStatus`), `/admin/users` (`q`, `role`,
  `active`), alerts (`/student/alerts`, `/advisor/alerts`: `unread` filter). Search: case-insensitive name or
  SDU id, done in the database (JPQL/Specification), not in memory.
- The roster response gets the fields the redesigned list needs, computed per page in bulk (no per-student
  requests from the browser like `AdvisorPages.tsx` does today): main factor (metric, course, value), trend
  direction from the last two snapshots, last successful sync, data-stale flag (connection inactive **or** a
  dataset failed). The open-follow-ups count is added by WP-2.2.
- Frontend: `Pagination`, `SearchInput` (debounced, synced to the URL query), filters synced to the URL.
Acceptance: US16 QA 1-2 + test script "Search and paging"; alert history older than 20 is reachable.

### WP-2.5 Story leftovers (G6, G7, G8)

Branch per item: `feat/us10-semester-gpa`, `feat/us20-monitoring-lists`, `feat/us3-edit-staff`.

- US10: GPA per semester (credit-weighted, same rule as `RiskServiceImpl.cumulativeGpa`) in the transcript
  response, shown in each semester header.
- US20: `GET /admin/sync/expiring?days=7` and `GET /admin/sync/failed` (paginated: student, error in words,
  when) + the two tables on Overview; keep the 3-day student warning as is, make the admin window 7 days as the
  story says.
- US3: `PATCH /admin/users/{id}` (full name, email; uniqueness checks; students not editable) + edit modal.
Acceptance: US10 "GPA per semester"; US20 QA 2-3; US3 "Edit a staff account's name/email".

---

## Phase 3. UX redesign (UX_REDESIGN.md)

Do it after Phase 2 so the new panels land in their final place; the routes from WP-1.3 stay.

| WP | Branch | Scope |
|---|---|---|
| WP-3.1 | `feat/ui-shell` | header (wordmark, data chip, bell with polling for now, user menu), role nav config, formatting rules (§5) and helpers with tests |
| WP-3.2 | `feat/ui-student` | Home, Courses (absorbs Absence Limits), course page, Record (transcript + plan), Notifications inbox |
| WP-3.3 | `feat/ui-advisor` | Students list, student page with tabs (Overview with insight + drivers, Courses, Schedule, Record, Interventions), Follow-ups page |
| WP-3.4 | `feat/ui-admin-settings` | Admin Overview with US20 lists, Students, Staff, Risk formula polish, Settings |

Each PR: before/after screenshots (desktop + 375 px, both themes) in the description, and the §6 acceptance
list of UX_REDESIGN.md for the pages it touches. Split big page files while rewriting them.

---

## Phase 4. Assistant chat (AI_ASSISTANT.md §3)

| WP | Branch | Scope |
|---|---|---|
| WP-4.1 | `feat/assistant-backend` | migration (conversations, messages, consents), services, tools, SSE endpoint, limits, consent, tests §3.8 |
| WP-4.2 | `feat/assistant-ui` | `utils/sse.ts` reader, chat page for students, Assistant tab for advisors, entry points ("What can I do?", "Ask about this course"), notice, tests |

nginx (repo file `frontend/nginx.conf`): a `location ^~ /api/v1/assistant/` and `/api/v1/notifications/`
with `proxy_buffering off; proxy_read_timeout 300s;` (D8). The **host** nginx on the server (in front of the
container) and Cloudflare must not buffer either: check `/etc/nginx/sites-enabled/default` with the owner
(needs sudo) and test streaming on production after the deploy. If the host buffers, ask the owner to add
`proxy_buffering off` for `spms.alimberdi.tech`.

Acceptance: §3.8 tests; §3.9 manual checks with the chosen model; the app works with AI off (chat hidden).

---

## Phase 5. Notifications (D9)

| WP | Branch | Scope |
|---|---|---|
| WP-5.1 | `feat/notification-stream` | `AlertCreatedEvent` published (after commit) wherever an `AcademicAlert` is saved (risk, absence, SDU expiry, insight ready for advisors), `NotificationHub` (user → emitters, max 3 per user, heartbeat 25 s, cleanup on error/timeout), `GET /notifications/stream` with events `alert`, `unread-count` and `sync-finished` (so open data views reload; a sync can change grades without any alert), `GET /notifications?unread&since&page`; additive alert columns for a structured destination (`course_lesson`, `course_year`, `course_term`) filled for absence alerts, exposed as a `link` in `AlertResponse` |
| WP-5.2 | `feat/notifications-ui` | `NotificationProvider`: on sign-in/entry show toasts for unread alerts newer than the last seen (stored per user in localStorage), live stream sharing the token refresh (D8) with reconnect/backoff, `since` catch-up after reconnect and polling fallback, bell updates live, data views reload on `sync-finished` (their own polling drops to a slow fallback), deep links, Settings toggle for browser notifications (Notification API, only when the tab is hidden) |
| WP-5.3 | `feat/web-push` (stretch) | service worker, VAPID keys from env, `push_subscriptions` table, send on alert; only after everything else is merged and with the owner's OK (new env vars on prod) |

Acceptance: a sync that raises a level shows a toast for the student within seconds without a reload (and for
the advisor); opening the site with 2 new unread alerts shows 2 toasts once, not on every page change; the
bell count matches the inbox; with the stream blocked the badge still updates by polling.

---

## Phase 6. US21: integration, regression, docs, demo

### WP-6.1 Leftovers if time allows

`feat/us4-delete-my-data` (D19, G10). OpenAPI only if the owner says so (D17).

### WP-6.2 Regression suite (`test/regression`)

- Backend: one Spring Boot + Testcontainers test per role journey with SDU mocked (the pattern of
  `SduSyncIntegrationTest`): student sign-in → sync → dashboard → course → assistant (mocked AI); advisor list
  → student → insight → intervention; admin create staff → assign advisor → change risk config → rescore.
- Frontend: Vitest component tests for Home, Courses, Students list states (loading/empty/error/data).
- `docs/qa/REGRESSION.md`: per-role manual checklist (all QA scenarios of US1-US21 from the xlsx, one line
  each, with the test that covers it or "manual").

### WP-6.3 Documentation (`docs/final-docs`)

- README: features per role, architecture, configuration (all new env vars with defaults), API table, AI and
  privacy section, how to run locally (US21 QA 3: a reviewer follows it on a clean machine).
- `docs/USER_GUIDE.md`: short guide per role with screenshots.
- `sprints/ROADMAP.md` and `sprints/README.md`: final statuses; a Sprint 6-7 defence document like
  `sprints/defence.md` (demo script, QA → test mapping, expected questions incl. "how is AI kept honest").
- `docs/SSPMS_user_stories.xlsx`: update the Status column (date of the update in the header), test-script
  marks (New → Pass), owners consistent with the Change Log. Edit with openpyxl keeping formatting; close Excel
  first (a `~$` lock file means it is open).
- `.agents/AGENTS.md` (local): directory structure (new `ai/` package), post-mortem lines for real bugs.

### WP-6.4 End-to-end on production (needs the owner)

Real SDU account sign-in, full demo script, the nightly job checked in the logs (US8 task), real-data checks
of US7/US9/US14 (letter grades, P/F courses, weekday/time formats, calibration of risk defaults). The agent
prepares the checklist and runs everything it can as staff and the demo student. For the real-student parts the
agent **never needs or asks for SDU credentials**: either the owner walks through the checklist in his own
browser and reports, or, if he prefers, he signs in with SDU himself in the agent's browser panel (wmux), and the
agent then only looks and reads in that session (no changes such as Disconnect), and signs out at the end.
