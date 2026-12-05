# Smart Student Performance Monitoring System (SSPMS)

University team project for INF451 Project Management (7 sprints, Sep–Dec 2026).

- Adilkhan Kerimshe (240103108)
- Asset Kozhan (240103139)
- Nartay Zhaksybay (240103181)
- Nursat Manarbekuly (240103200)
- Bagdatuly Nurkanat (230103216)

**Quick links:** [Project structure](#project-structure) · [Running locally](#running-locally) · [Tests](#tests)

## What it does

SSPMS helps SDU students and their academic advisors notice academic trouble early.

A student signs in with their **SDU portal account**. SSPMS then pulls their grades, absence percentages,
schedule, transcript and study plan from **SDU Platform** and keeps them up to date.
From that data it computes a transparent, formula-based **risk score** (no machine learning) and shows:

- **Students:** a home page that says the risk level, its main reason and what to do next; courses with grades,
  absences and the limit, a page per course, weekly timetable, transcript with GPA per semester, study plan,
  notifications, and an AI assistant that answers questions about their own data.
- **Academic advisors:** their assigned students sorted by risk with search and filters, each student's full
  picture (courses, schedule, record), an AI explanation of the risk with one next step, a log of follow-ups
  (interventions) from open to resolved, alerts, and the assistant about one assigned student.
- **Administrators:** an overview with counters and who needs attention (access ending within 7 days, failed
  syncs with the reason), the student roster with SDU state, advisor assignment, staff accounts and the risk
  formula settings.

The AI only explains numbers SSPMS already has. It never computes or changes the risk score.

No academic data is typed in by hand. Earlier sprints planned a manual teacher gradebook; that model was
replaced in October 2026 when SDU Platform's API became available (see [sprints/README.md](sprints/README.md)).

## How the SDU integration works

SDU Platform (`https://api-sdu.alimberdi.tech`, our own instance of the SDU Platform `api`) is an OAuth 2.0 provider, not run by the
university. SSPMS is registered there as a public client and uses Authorization Code + PKCE (S256).

1. The student clicks **Sign in with SDU**; the backend creates an authorization attempt (hashed `state`,
   PKCE verifier, browser-binding cookie) and redirects to SDU Platform.
2. The student logs in and approves access on SDU Platform. SSPMS never sees the SDU password or 2FA code.
3. SDU Platform redirects to `/api/v1/auth/sdu/callback`. The backend validates and consumes the attempt,
   exchanges the code for an access token, reads `/profile`, and finds or creates the student account.
4. The SDU access token is stored **encrypted (AES-256-GCM) on the server only**. The browser receives a
   one-time code and trades it for SSPMS's own JWT pair.
5. Data is synced into our database: in the background after sign-in, when the dashboard is opened with
   stale data, and nightly at 03:00 (Asia/Almaty) for every student with a live token. Grades and absences
   are read one term at a time, in parallel with the other datasets (at most `SDU_SYNC_CONCURRENCY`
   requests); SDU Platform reads all terms once and serves the term requests of that sync from it, so a
   full sync takes about 10 s. A failed dataset keeps its previous data; 401 marks the connection
   expired, 409 asks the student to sign in again.
6. Each of the six datasets (profile, grades, attendance, schedule, transcript, curriculum) has its own sync
   state: last attempt, last success, error code and, for grades and absences, the terms that failed. The
   next sync retries only what failed, and risk is recalculated only once grades, absences and transcript
   are all current, so a half-synced student never gets an invented score. One sync stops starting new
   requests after 8 minutes (`app.sdu.sync-deadline`).
7. SDU tokens last 30 days and cannot be refreshed; students are warned three days before expiry.

Staff (advisors and administrators) are not SDU students and sign in with a username and password.

## Advisor accounts

SDU names each student's advisor. During sync, a student without an advisor gets that person automatically:

- If an advisor account with the same name exists (word order and case ignored), it is used.
- Otherwise an advisor account is created from the name: "Sagynysh Nartaikyzy" becomes username `sagynysh`
  and email `sagynysh.nartaikyzy@sdu.edu.kz` (Kazakh/Russian Cyrillic is transliterated; a taken username or
  email gets a free variant). The password is a long random value that nobody knows.
- An admin gives the advisor access with **Reset password** on the Staff Accounts page; the new password is
  shown once. The advisor can then change it under **Settings** (profile menu).
- An admin's manual choice is never overridden; ambiguous names and deactivated accounts are skipped.

Admins can also create advisor accounts by hand, e.g. to test the advisor pages.

## Risk score

For each student, three components are scored 0–100 (0 = no risk, 50 = at the warning cutoff, 100 = at or
past the critical cutoff) and combined with admin-configured weights:

| Component | Source | Default weight | Warning / critical |
|---|---|---|---|
| Absences | highest course absence % in the current term | 40 % | 15 % / 25 % |
| Current grade | mean SDU grade of current-term courses | 40 % | below 70 / below 50 |
| GPA | credit-weighted GPA from the transcript | 20 % | below 2.50 / below 2.00 |

A score of 30 or more is MEDIUM risk and 60 or more is HIGH risk (both configurable). Components without SDU
data are left out and the weights are renormalized. Every recalculation is stored for the trend chart, and a
rise in level creates alerts for the student and their advisor. Saving new settings rescores every student at
once (without alerts), and the dashboard shows how many points each component adds and which course is behind it.

What SDU's `grade` is (checked on real data, Oct 2026): the portal's **Total** column, the course's final score
out of 100 (prefinal PF ×0.6 + final FIN ×0.4, e.g. PF 85, FIN 80 → 83). It is empty while a course is in
progress (letter `IP`), and SDU sends no PF either until assessments are entered, so during a term the current-
grade component covers only the courses that already have a total and the risk rests mostly on absences and
GPA. The default cutoffs follow SDU's letter scale: below 50 is F (critical), below 70 is under C+ (warning).

## AI: risk insight and assistant

- **Models:** Claude (Anthropic) through the official Java SDK answers when `ANTHROPIC_API_KEY` is set. Google Gemini
  through Spring AI is the fallback when Claude is down, too slow or at its limit, and the only provider when there
  is no Claude key. A refusal by Claude is final and never sent to the fallback. Sonnet 5.5 was chosen by measuring (D31).
- **Risk insight:** written in the background when a sync changes a student's level, or on the advisor's request. It
  explains the stored score, must name its real main factor and is rejected otherwise.
- **Assistant:** the question is stored, the answer is written in the background and saved as it grows; the page polls,
  so no long connection has to survive the proxies. One question at a time per conversation.
- **Privacy:** nothing is sent before the user accepts the notice that names the services; a service added later is
  asked about again. Names, emails and SDU ids are not sent (only the first name in a student's own chat). Prompts
  and answers are never logged. Conversations are visible to their owner only.
- **Limits:** questions per user and day, a daily total for all users, and a daily number of insights.

## Tech stack

- **Backend:** Java 21, Spring Boot 4.1, Spring Security (JWT), Spring Data JPA, Flyway, PostgreSQL 16,
  MapStruct, Lombok, Spring `RestClient` for SDU Platform, the Anthropic
  Java SDK (Claude) and Spring AI (Gemini, OpenAI-compatible) for the AI features.
- **Frontend:** React 19, TypeScript, Vite, React Router, Tailwind CSS 4, axios, recharts, lucide-react; Vitest.
- **Delivery:** Docker images built and pushed to GHCR by GitHub Actions on `master`, deployed over SSH.

## Project structure

```
backend/                Spring Boot API (context path /api/v1)
  .../integration/sdu   SDU Platform client, PKCE, token encryption, response mapping
  .../ai                Claude and Gemini gateways, insight, assistant chat, context sent to the model
  .../service/impl      sign-in, sync, risk, student/advisor/admin services, nightly scheduler
  .../resources/db/migration   Flyway migrations V1-V13
frontend/               React single-page app
docs/                   ERD, user stories workbook, QA notes
sprints/                sprint plans and status
```

The database schema is described in [docs/ERD.md](docs/ERD.md).

## API overview

With `API_DOCS_ENABLED=true` (for local runs; off by default, whatever the profile) the backend serves the full
description: Swagger UI at <http://localhost:8080/api/v1/swagger-ui.html> (sign in with `POST /auth/login`, then
**Authorize** with the access token) and OpenAPI JSON at `/api/v1/v3/api-docs`. Production does not set it.

All paths are under `/api/v1`; responses are wrapped in `{ "success": true, "data": ... }`. Errors use one
shape: `{ "statusCode", "message", "errors" (validation errors per field), "code", "details" }`, where `code` is
a machine-readable reason (e.g. `ACCOUNT_LOCKED`) and `details` holds its values (e.g. `retryAfterSeconds`).
Lists are paged: `?page` (from 0) and `?size` (default 20, max 100) return `{ "content": [...], "page": { "size",
"number", "totalElements", "totalPages" } }`. Search and filters run in the database: `/advisor/students?search&level&isDataStale&sort=risk|name`,
`/admin/students?search&advisorId&hasAdvisor&sduStatus&isExpiringSoon&hasFailedSync&sort`,
`/admin/users?search&role&isActive`, `/student/alerts` and `/advisor/alerts` with `?isRead=false`.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/login` (staff), `POST /auth/refresh`, `GET /auth/sdu/authorize`, `GET /auth/sdu/callback`, `POST /auth/sdu/exchange` |
| Student (own data) | `GET /student/dashboard`, `/periods`, `/grades?year&term`, `/absences?year&term`, `/absence-limits`, `/course?lesson&year&term`, `/schedule`, `/transcript`, `/curriculum`, `/alerts`, `/sdu`; `POST /student/sdu/sync`, `POST /student/sdu/disconnect`, `DELETE /student/account` (deletes the account and all its data) |
| Advisor (assigned students only) | `GET /advisor/students`, `/advisor/alerts`, `/advisor/students/{id}`, `.../grades`, `.../absences`, `.../transcript`, `.../curriculum`, `.../schedule`, `.../course?lesson&year&term`, `.../absence-limits`, `GET/POST .../insight` (AI risk insight, US18), `GET/POST .../interventions`; `GET /advisor/interventions`, `PATCH /advisor/interventions/{id}/resolve` |
| Assistant (student, advisor; own conversations only) | `GET/POST /assistant/consent`, `GET/POST/DELETE /assistant/conversations`, `DELETE /assistant/conversations/{id}`, `GET/POST .../messages` (202, answer in the background), `POST .../messages/{messageId}/retry`, `GET /assistant/suggestions` |
| AI | `GET /ai/status` (which AI features are on, any signed-in user) |
| Student, advisor | `GET /alerts/unread-count`, `PATCH /alerts/{id}/read`, `POST /alerts/read-all` (own alerts only) |
| Admin | `GET /admin/overview`, `GET/POST /admin/users`, `PATCH /admin/users/{id}`, `PATCH /admin/users/{id}/toggle-status`, `POST /admin/users/{id}/reset-password`, `GET /admin/students`, `PATCH /admin/students/{id}/advisor`, `GET /admin/students/{id}/sdu`, `POST /admin/students/{id}/sync`, `GET/PUT /admin/risk-config` |
| Users | `GET /users/me`, `POST /users/me/password` (staff), `GET /users/{id}` (admin); Telegram (students and advisors): `GET /users/me/telegram`, `POST /users/me/telegram/link`, `DELETE /users/me/telegram` |
| Telegram | `POST /telegram/webhook`: called by Telegram only, refused without the `X-Telegram-Bot-Api-Secret-Token` header |

## Running locally

Requirements: JDK 21, Maven, Node 22.13+, PostgreSQL 16 (or Docker).

1. Copy `.env.example` to `.env` and fill it in:
   - `SDU_CLIENT_ID`: register the app once with SDU Platform (see below).
   - `SDU_TOKEN_ENC_KEY`: 32 random bytes in base64, e.g. `openssl rand -base64 32`. Keep it stable.
   - `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD`: the first administrator, created on startup only while no
     administrator exists.
2. Start PostgreSQL, e.g. `docker compose -f docker-compose.db.yaml up -d`.
3. Backend: `cd backend && mvn spring-boot:run` (Flyway applies the migrations).
4. Frontend: `cd frontend && npm install && npm run dev`, then open http://localhost:5173.

Alternatively `docker compose -f docker-compose.dev.yaml up --build` runs everything in containers.

The container frontend is available at http://localhost:3000. Its nginx proxies `/api/` to
`backend:8080`, preserving `/api/v1`. Docker OAuth returns to
`http://localhost:3000/auth/sdu/complete`; override `DOCKER_SDU_FRONTEND_COMPLETE_URL` if needed.
The separate `SDU_FRONTEND_COMPLETE_URL` setting remains for the locally run backend with Vite
on port 5173. Keep `SDU_REDIRECT_URI` equal to the callback registered with SDU (normally
`http://localhost:8080/api/v1/auth/sdu/callback` locally).

After changing nginx configuration, rebuild the frontend container:
`docker compose -f docker-compose.dev.yaml up -d --build frontend`.

### Registering with SDU Platform (once)

```bash
curl -X POST https://api-sdu.alimberdi.tech/oauth/clients \
  -H "Content-Type: application/json" \
  -d '{"client_name":"SSPMS","redirect_uris":["http://localhost:8080/api/v1/auth/sdu/callback","https://spms.alimberdi.tech/api/v1/auth/sdu/callback"],"scope":"profile:read schedule:read grades-attendance:read academic-profile:read transcript:read courses:read","token_endpoint_auth_method":"none"}'
```

Put the returned `client_id` into `SDU_CLIENT_ID`. Redirect URIs must match exactly; changing scopes needs a
new registration and students must sign in again.

### Production notes

- Set `SDU_REDIRECT_URI` and `SDU_FRONTEND_COMPLETE_URL` to the HTTPS domain and `SDU_SECURE_COOKIE=true`.
- The reverse proxy must forward `/api/v1/auth/sdu/*` to the backend.
- Run with the `prod` Spring profile.
- `GET /api/v1/actuator/health` is open without a token and answers `{"status":"UP"}` (200) or `DOWN` (503),
  nothing more; every other actuator endpoint is refused, also with a token. The deploy job rolls back unless it answers 200 within
  3 minutes.
- The frontend nginx sends security headers and a Content-Security-Policy (`frontend/security-headers.conf`):
  scripts only from the site itself, styles and fonts also from Google Fonts. The CSP carries a per-request nonce
  so the bot-detection script Cloudflare injects into HTML pages keeps working. HSTS is left to Cloudflare.
- AI features are on when `ANTHROPIC_API_KEY` is set (Claude) or `AI_MODEL_API_KEY` and `AI_MODEL_ID` are both set
  (Gemini; the fallback when both are). Without either the app runs with AI hidden and `GET /api/v1/ai/status` says so.
  - Claude: `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`), `ANTHROPIC_CHAT_EFFORT` (`low`), `ANTHROPIC_INSIGHT_EFFORT`
    (`medium`). The container gets the key only if the production compose file passes it, e.g.
    `ANTHROPIC_API_KEY: ${SPMS_ANTHROPIC_API_KEY:-}` under the backend's `environment`.
  - Gemini: its OpenAI-compatible API by default, or OpenRouter when the model id looks like `vendor/model`;
    `AI_BASE_URL` overrides both, `AI_INSIGHT_MODEL_ID` sets another model for insights.
  - Flags and limits: `AI_INSIGHTS_ENABLED`, `AI_CHAT_ENABLED` (both `true`), `AI_STUDENT_DAILY_QUESTIONS` (40),
    `AI_ADVISOR_DAILY_QUESTIONS` (150), `AI_TOTAL_DAILY_QUESTIONS` (500), `AI_INSIGHT_DAILY_MAX` (200).
- Password sign-in (staff) is protected against guessing: a username is locked for
  `APP_AUTH_LOCKOUT_DURATION` (default `15m`) after `APP_AUTH_MAX_FAILED_ATTEMPTS` (default `5`) consecutive
  failures. After `APP_AUTH_MAX_FAILED_LOGINS_PER_MINUTE` (default `30`) failed sign-ins in one minute, usernames
  that already have failed attempts wait for the next minute, while a first attempt still goes through. Refused
  sign-ins get HTTP 429 with code `ACCOUNT_LOCKED` or `TOO_MANY_ATTEMPTS` and a `Retry-After` header. The counters
  live in memory (one backend instance).

## Tests

- Backend: `cd backend && mvn test`. SDU Platform is mocked (MockRestServiceServer / Mockito); no real
  credentials are used. Covers the OAuth flow (denied consent, wrong/replayed/expired state, wrong PKCE
  verifier, two students isolated), sync failure handling, the risk formula, admin rules, and the AI
  gateways against local servers that answer like Anthropic and Gemini.
  The `*IntegrationTest` classes run against a real PostgreSQL in Testcontainers and need a running Docker engine.
- Frontend: `cd frontend && npm run lint && npm run build && npm test`. `npm test` runs the Vitest unit and
  component tests (`src/**/*.test.ts(x)`, jsdom + Testing Library; `npm run test:watch` while developing) and
  then the node test script in `scripts/`. `npm run test:ui` runs browser
  checks of the SDU sync states against the production build with stubbed API responses (needs Chrome; set
  `CHROME_PATH` if it is not in the default location). See [docs/qa/QUL-6-ui-verification.md](docs/qa/QUL-6-ui-verification.md).
