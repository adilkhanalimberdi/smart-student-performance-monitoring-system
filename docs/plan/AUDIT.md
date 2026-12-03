# Audit (19.11.26)

> A snapshot of 19.11.26. The current state is in [README.md](README.md) and `sprints/ROADMAP.md`.

What the code on `master` (610dd7e) does against `docs/SSPMS_user_stories.xlsx`, and what is broken or missing.
I read the whole backend and frontend and looked at production as the demo student. Every finding has an ID
that [PLAN.md](PLAN.md) refers to. Line numbers are as of 610dd7e.

Severity: **High** = wrong data, a security gap or a story that cannot pass QA; **Medium** = visible defect or
missing story scope; **Low** = polish.

## 1. User stories: what is left

| Story | Status in code | What is missing | Finding |
|---|---|---|---|
| US1 Schema & API | Done | OpenAPI deferred | G9 |
| US2 Login & roles | Done | Lockout after wrong passwords deferred | S1 |
| US3 Staff accounts | Done | Edit name/email deferred | G8 |
| US4 SDU connection | Done | "Delete all my synced data" deferred | G10 |
| US5 SDU sign-in & sync | Done | - | |
| US6 Roster & advisor | Done | Pagination | G5 |
| US7 Grades & absences | Done | QA on real SDU data (letter grades, P/F) | G12 |
| US8 Background sync | Done | Check the nightly job on production | G12 |
| US9 Timetable | Done | Check SDU weekday/time formats on real data | G12 |
| US10 Transcript & plan | Partial | **GPA per semester** (story task "New") | G6 |
| US11 Course detail | Partial | **Advisor opens a student's course page** (QA scenario 3); "what drives the course risk" | G3 |
| US12 Absence limits | Done | - | |
| US13 Risk settings | Done | - (who/when is shown on the page) | |
| US14 Risk engine | Done | Calibration on real data (manual) | G12 |
| US15 Student dashboard | Done | - | |
| US16 Advisor dashboard | Partial | **Search and paging** (test script "New") | G4 |
| US17 Alerts | Done | Alert lists capped at 20, no paging | G5 |
| US18 AI insight | **Not started** | Everything; the app does not even start without an AI key | G1, B6 |
| US19 Interventions | **Not started** | Everything (table exists since V3) | G2 |
| US20 Sync monitoring | Done | Story asks for **lists** of connections expiring **within 7 days** and of failed syncs; the code has counters and per-row flags with a **3-day** window | G7 |
| US21 Integration & demo | Not started | E2E run with real SDU, regression checklist, final docs, rehearsal, xlsx status sync | G12, D1 |

## 2. Bugs

| ID | Sev | Where | What happens | Fix |
|---|---|---|---|---|
| B1 | Medium | `frontend/src/pages/CoursePages.tsx:120-124` | A course with a current grade but no letter/final shows "95.0" with "Not graded yet" under it (seen on prod). | Say "In progress, final grade not issued yet" when `grade` is set and `finGrade`/`letterGrade` are empty. |
| B2 | High | `frontend/src/pages/StudentPages.tsx:70` | "Based on data from …" takes `riskHistory[0]`, but the backend sorts history **ascending**, so it shows the **oldest** snapshot of the last 30 (prod: "Nov 1" while data is from Nov 19). | Use the last element, or better a `riskComputedAt` field from the backend (snapshots are stored only when the score changes, so even the last one can be old: use `profile.updated_at`/last recalculation time). |
| B3 | Medium | `frontend/src/App.tsx` | Navigation is `useState`, no URLs: refresh drops you to the dashboard, browser Back leaves the app, links cannot be shared, "Back to grades" on the course page is hard-coded even when you came from Absence Limits, and the sidebar keeps highlighting the previous page. `react-router-dom` is in `package.json` but unused. | Routing with real URLs (PLAN WP-1.3). |
| B4 | Medium | course tables (`StudentPages.tsx`, `CoursePages.tsx`) with `onClick` on `<tr>` | Course rows are not focusable or reachable by keyboard; the Absence Limits page has 11 focusable elements in total. (Advisor student names are buttons and alerts have key handlers; they are fine.) | Rows navigate through a real `<a>`/`Link` in the first cell (whole row stays clickable). |
| B5 | Low | `service/impl/DemoStudentSimulator.java:61` | Demo profile is created with `totalCredits(0)`, so the UI shows GPA **0.00** without any transcript, against the "null is not zero" rule. | Create it with `totalCredits`/`totalEcts` **null** (`toSummary` hides GPA while credits are null). `cumulative_gpa` is NOT NULL in the schema, so it stays `0`. |
| B6 | High | `application.yaml` `spring.ai.openai.api-key: ${AI_MODEL_API_KEY}` and `chat.model: ${AI_MODEL_ID}` | Neither has a default, so with the variables missing the placeholders cannot be resolved and the app most likely fails at startup. US18 requires "the application must start without an AI key". **Unverified:** `application-test.yaml` sets both, so the tests do not show it; verify by starting the dev profile with both unset. | `app.ai.*` flags + empty defaults (DECISIONS D4). |
| B7 | Medium | `AdvisorController` | No course-detail, schedule or absence-limit endpoints for advisors; US11 QA scenario 3 fails. | WP-2.3. |
| B8 | - | - | *Withdrawn:* the advisor overview already shows the drivers (`RiskAndGpa` renders `RiskDrivers`). | - |
| B9 | Medium | `/admin/students`, `/admin/users`, `/advisor/students`, `findTop20ByUserId…` | Lists load whole; alerts are capped at 20 so older ones are unreachable. Global rule: lists are paginated. | WP-2.4. |
| B10 | Low | alert texts in `RiskServiceImpl` (226-252), UI | Numbers and enums leak raw: "risk score rose to 100.00 (was MEDIUM)", "Your academic risk is now HIGH"; numbers rendered in a monospace font next to proportional text. | Format scores as integers, levels as words ("high"), `font-variant-numeric: tabular-nums` instead of mono. |
| B11 | Low | `RiskServiceImpl.raiseRiskAlerts` | A score oscillating around a threshold creates a new alert on every rise (prod demo student: 28 unread). Mostly caused by the demo simulator; real data moves slowly. | Leave the rule as the story says; turn the simulator off on prod (D12). Optional: one RISK_LEVEL_UP per level per 7 days. |
| B13 | Medium | `.github/workflows/build-test-push-deploy.yaml` deploy step | The post-deploy check treats **any** HTTP code as healthy (it probes `/api/v1/health`, which returns 401), so a backend answering 500 still counts as a good deploy and no rollback happens. | Anonymous `/actuator/health` returning 200 only when up, and the probe requires 200 (WP-1.1). |
| B14 | Low | `SduAuthServiceImpl.createStudent:256` | When SDU sends no name, `full_name` falls back to the SDU student ID, so "the student's first name" can be an ID. | AI context: send a first name only when it is not the SDU ID (AI_ASSISTANT §1.5). |
| B12 | Low | `frontend/src/pages/StudentPages.tsx:435-448` + banner + `SduSyncSummary` | SDU status is shown three times on the dashboard (banner, "Last synced" line, footer) and again in Settings. | Redesign (UX doc). |

## 3. Security

| ID | Sev | What | Fix |
|---|---|---|---|
| S1 | High | `/auth/login` has no lockout or rate limit (US2 deferred). The admin credentials were leaked on 30.10 and rotated; brute force is still unthrottled. | Lock a username for 15 min after 5 wrong passwords + a global cap on failed logins (no per-IP limit, see D13); log the lockout without the password. |
| S2 | Medium | Access and refresh tokens live in `localStorage` (`repository/TokenRepository.ts`), and nginx sends no CSP. One XSS = stolen 30-day refresh token. The AI chat adds model-generated text to the page, which raises the stakes. | Strict CSP + security headers in `frontend/nginx.conf`; render AI output as plain text/safe markdown (no `dangerouslySetInnerHTML`). Moving tokens to httpOnly cookies is a larger change, kept as an option (D10). |
| S3 | Medium | No security headers at all in `frontend/nginx.conf` (X-Content-Type-Options, Referrer-Policy, X-Frame-Options/frame-ancestors, Permissions-Policy). | Add them; HSTS only where TLS terminates (check the host proxy). |
| S4 | Medium | Production: `.env.bak.20261030085306` with the old admin password is still on the server; the local `.env` still has `admin123`. | Owner action (see README "Owner actions"). |
| S5 | Medium | Production runs `APP_DEMO_ENABLED=true`: a fake "Demo Student" with fabricated grades and alerts lives next to real students, against the "no mock data" rule and US21 ("No mock data in the demo"). | Stays on for now by owner decision (D12); revisit before the defense. |
| S6 | Low | AI features will send student data to an external provider (Google Gemini, free tier: content may be used by Google). | Data minimisation and a notice (D3, D4, D6). |
| S7 | Low | Actuator is on the classpath; everything except `/auth/**` requires a token, so it is closed. | Expose only `health` anonymously (needed for B13), nothing else. |

## 4. UX problems (from the code and prod)

- **Data spread over pages.** Grade and absence of one course appear on Dashboard, Grades & Absences, Absence
  Limits and the course page, each in a slightly different table. Absence Limits is a whole nav item for one column.
- **Repetition.** SDU status ×3 on one page (B12); "Updated from SDU …" next to every block; risk shown as
  level + score + drivers + trend + alerts in separate boxes without a single "what should I do" sentence.
- **No next step.** The student sees numbers and colors, but nothing says "the one thing to do now"; the advisor
  sees a list, not "who needs me today and why".
- **Alerts are a page**, not a notification: new alerts are only discovered by opening the Alerts tab; the badge
  refreshes every 2 minutes.
- **Advisor flow is clumsy.** "Student Detail" is a nav item that is empty until you pick a student; the detail page
  lacks drivers, schedule, course pages, interventions and insight.
- **Navigation** (B3) and **keyboard access** (B4).
- **Wording and formatting** (B10): "score 5/100" vs "100.00", ALL-CAPS levels, raw ISO-like dates in the trend axis
  ("Nov 19, 2026, 1:54 AM" repeated on every tick).
- **Header** shows the long product name; DESIGN.md asks for a small "SPMS" wordmark.

## 5. Technical debt worth fixing on the way

- `StudentPages.tsx` (734 lines) and `AdminPages.tsx` (867 lines) hold many components each; split by page as
  they are rewritten.
- Polling everywhere (dashboard 15 s, advisor detail 30 s on three endpoints, admin 15 s, badge 120 s). The
  notification stream (WP-5) replaces the badge polling; data views still need a refresh signal, because new
  grades or a failed sync do not always produce an alert (a `sync-finished` event can trigger the reload).
- `.agents/` (AGENTS.md, DESIGN.md, design prompt) is git-ignored, so teammates and CI agents never see the
  project rules. Decision D1.
- Owners differ between the xlsx (Nurkanat Bagdatuly on US9/US12/US20) and `sprints/ROADMAP.md`; the xlsx
  "Status" column is from 09.10.26.
