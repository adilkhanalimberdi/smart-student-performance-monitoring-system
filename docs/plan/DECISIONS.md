# Decisions

Architecture and product decisions for the final push (Sprints 6-7 and the redesign). Each one says what was
decided, why, and what it means for the code. **Accepted** decisions are binding for the implementing agent.
**Owner** decisions need Adilkhan's answer. Until he answers, the agent uses the stated default, which is always
the safe one, and never changes production configuration on its own.

New decisions taken during implementation are appended here with the next number.

---

## D1. Plan documents live in `docs/plan/`. Accepted

`.agents/` is in `.gitignore`, so AGENTS.md and DESIGN.md never reach the repository. The plan has to be
reviewable in a PR and visible to the team, so it lives in `docs/plan/`. `.agents/` stays the local agent
context; the agent reads it but does not move it. Whether to un-ignore `.agents/` is the owner's call (not
needed for this plan).

## D2. Git flow: one branch per work package, PR, merge when green. Accepted

- Branch names: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `test/…`, `ci/…`, created from fresh `master`.
- Every merge to `master` **deploys to production** (`.github/workflows/build-test-push-deploy.yaml`). So a PR
  is merged only when: CI is green (backend tests, frontend lint/build/test), the self-review in
  [PLAN.md](PLAN.md) §0 passes, the work package's acceptance checks pass, and nothing half-done reaches users.
  Unfinished user-facing work stays behind a flag (`app.ai.enabled`, etc.) or on its branch.
- Squash or merge commit is fine; commit messages follow Conventional Commits in English; **no AI
  attribution** lines anywhere (owner's global rule).
- Migrations are additive and backward compatible with the previous release (the deploy rolls back the image,
  not the database).
- No force-push, no history rewrite, no branch deletion without asking.

## D3. AI provider: Spring AI + OpenRouter, model from configuration. Accepted (model choice: Owner)

The project already depends on `spring-ai-starter-model-openai` 2.0.0 pointed at OpenRouter
(`application.yaml`), and the owner wants Spring AI kept (memory: "Keep Spring AI config"). No new SDK.

- Production currently uses `liquid/lfm-2.5-2.6b:free`, a 2.6B free model. It is not good enough for a chat
  agent that must follow a long system prompt, call tools and stay grounded. **Owner decision:** pick a
  tool-calling model with a large context on OpenRouter (a small fast frontier model is enough; cost is
  per-token). Default until then: the code works with any OpenAI-compatible model, and features that need
  tool calling degrade to "context only" when `app.ai.tools-enabled=false`.
- Two model settings so cost can be tuned: `AI_MODEL_ID` (chat) and `AI_INSIGHT_MODEL_ID` (insights, defaults
  to `AI_MODEL_ID`).

## D4. The app runs without AI. Accepted

US18: "The application must start without an AI key".

- AI is available only when `AI_MODEL_API_KEY` and a model id are non-empty (both get empty defaults, no
  unresolvable placeholder). Spring AI's chat auto-configuration must not fail without them (use the Spring AI
  **2.0** mechanism, e.g. `spring.ai.model.chat=none` or a conditional configuration; do not copy 1.x examples).
- Two release flags so each feature can be switched off separately: `app.ai.insights-enabled` and
  `app.ai.chat-enabled`. Their default is "on when AI is available", so production needs no compose change;
  the owner can set `AI_INSIGHTS_ENABLED=false` / `AI_CHAT_ENABLED=false` to turn one off.
- Students are told before any of their data reaches the provider: WP-2.1 ships a short privacy note (Home,
  once, and permanently in Settings): "SSPMS uses an external AI service to explain risk scores to your
  advisor and, if you use the assistant, to answer your questions. It receives your synced grades, absences and
  risk factors, not your email or SDU ID." Insights for advisors contain no names or ids (D6).
- Model capability is checked, not assumed: WP-2.1 adds a small manual check (documented in the PR) that the
  chosen model streams, follows the JSON output format and calls tools. Provider retries are bounded so the
  timeouts below hold (Spring AI retry settings).
- Our code depends on an `AiGateway` interface with two implementations: the Spring AI one and a
  `DisabledAiGateway` that throws `AiUnavailableException` → HTTP 503 with code `AI_UNAVAILABLE`.
- `GET /ai/status` tells the frontend whether to show AI features at all.
- Strict timeouts: insight 20 s, chat first token 15 s, whole answer 90 s. A failure never breaks the page
  that hosts the AI panel.

## D5. AI never computes the risk. Accepted

The risk score stays the formula in `RiskEvaluator`. The model only receives numbers that are already
computed and explains them. Prompts say so, and tests assert the risk tables are never written by AI code.

## D6. Privacy: send the minimum, tell the user. Accepted

- The context sent to the model has **no** email, SDU student ID, tokens, user UUIDs or advisor contact
  details. The student is "the student" (the student's own first name is allowed in student chat).
- First use of the assistant shows a one-line notice: answers are generated by an external AI service from
  your synced SDU data; do not paste passwords. Acceptance is stored in its own table `ai_consents`
  (`user_id` PK, `accepted_at`), not on `users`, because the user entity holds identity only.
- Users can delete their conversations. Conversations of a student are deleted with "delete my data" (G10).
- Logs never contain prompts or answers, only ids, token counts, latency and error codes.

## D7. Assistant = one agent, two audiences. Accepted

- **Student** chats about **themselves** only. **Advisor** chats about **one assigned student** per
  conversation (checked with `AdvisorService.checkAdvisee` on every request). **Admin** has no assistant.
- Context is built **on the server** for every turn (`StudentContextBuilder`), never sent by the client. The
  student id comes from the token (student) or from the path plus the advisee check (advisor).
- Read-only tools, bound on the server to the conversation's student, give the model details on demand
  (transcript, a course, schedule, study plan, risk history, interventions for advisors). No tool can write,
  and no tool takes a student id from the model.
- Full design: [AI_ASSISTANT.md](AI_ASSISTANT.md).

## D8. Streaming over `fetch`, not `EventSource`. Accepted

`EventSource` cannot send the `Authorization` header and our JWT lives in that header. Both the chat answer
stream and the notification stream use `fetch` with a `ReadableStream` reader and the SSE wire format
(`text/event-stream`) on the server (`SseEmitter`). A small reader in `frontend/src/utils/sse.ts`, no new
dependency. nginx gets `proxy_buffering off` and a long read timeout for these two locations only.

Because `fetch` streams bypass the axios interceptors in `frontend/src/service/api.ts`, the stream helper
must share the same token refresh: get a valid access token before opening (refresh if it expires within a
minute; production access tokens live 10 minutes), on 401 refresh once and reconnect, and abort every stream on
logout. The notification stream reconnects with backoff and, after reconnecting, fetches alerts `since` the
last one it saw so nothing is missed. Server side: SSE endpoints run on async dispatch, so test that
`JwtFilter`/security keep the principal on async dispatch.

## D9. Notifications: live in-app first, browser notifications second, Web Push optional. Accepted

The owner wants alerts to "arrive like push notifications when you open the site".

1. **On entering the site**: unread alerts that are new since the last visit show as toasts (max 3, then
   "N more"), each with an Open action that deep-links to the right page.
2. **While the site is open**: a per-user notification stream pushes new alerts the moment they are created
   (after commit). The header bell shows the unread count and a dropdown of the latest alerts. Polling stays
   only as a fallback when the stream is down.
3. **When the tab is hidden**: if the user turned on "Browser notifications" in Settings (permission asked from
   that toggle, never on page load), a system notification is shown via the Notification API.
4. **Web Push** (notifications while the site is closed: service worker + VAPID keys + a subscriptions table +
   a Java web-push library) is a **stretch goal** (WP-4.3), done only after everything else is merged.

Single backend instance, so an in-memory emitter registry is enough; documented as a limitation.

## D10. Tokens stay in `localStorage` for now, protected by CSP. Accepted

Moving to httpOnly cookies changes auth, CORS and CSRF handling across the app weeks before the defense. Instead:
strict Content-Security-Policy (no inline scripts, `connect-src 'self'`), security headers, and AI output
rendered without raw HTML. Revisit after the defense.

## D11. Real URLs with `react-router-dom`. Accepted

Already a dependency, currently unused. Every page gets a URL; course and student pages are deep-linkable;
notifications and chat answers can link into the app. Role guards redirect to the role's home.

## D12. Demo simulator on production. Owner

`APP_DEMO_ENABLED=true` on prod creates a fake student with fabricated grades and 28 alerts, against the "no
mock data" rule and US21 ("No mock data in the demo; real SDU sign-in"). **Recommended:** turn it off on prod
before the defense and delete the demo account's rows; keep the code for local development. **Default until
answered:** the agent fixes B5 in the simulator but does not touch the prod `.env`.

## D13. Login protection. Accepted

US2 deferred "lock an account for 15 minutes after 3 wrong passwords". After the credential leak this is due.
Lock a **username** for 15 minutes after 5 consecutive failures (3 is harsh for staff typing on phones; the
number is configurable, the QA sheet value 3 can be set in config for the demo), kept in Caffeine (already a
dependency), plus a **global** cap on failed logins per minute as a brute-force safety valve. The response does
not reveal whether the username exists. Lockouts are logged with the username, never the password.

No per-IP limit for now: requests pass Cloudflare → host nginx → container nginx, and the container nginx
appends to a client-supplied `X-Forwarded-For`, so the client IP cannot be trusted without changing the host
proxy. If the owner later configures the host to pass a trusted `CF-Connecting-IP`/`X-Real-IP` and the
container nginx overwrites (not appends) it, a per-IP limit can be added.

## D14. Pagination shape. Accepted

Spring Data `Pageable` with `@EnableSpringDataWebSupport(pageSerializationMode = VIA_DTO)` (already on). Lists
return `ApiResponse<PagedModel<…>>`: `content` + `page {size, number, totalElements, totalPages}`. Default size
20, max 100 (`spring.data.web.pageable.max-page-size`). The unused `PaginatedResult` type in
`frontend/src/types/api.ts` is replaced by a `Page<T>` type matching that shape. Sorting only through a
whitelist per endpoint mapped to entity fields, always with `id` as the last tie-breaker so pages are stable.
Paged queries must not fetch-join collections (row multiplication); fetch details per page instead. Applies to:
admin students, admin users, advisor students, alerts, interventions, conversations, chat messages (newest
page first).

## D15. One UI language: English. Accepted

The UI, alerts and docs stay English (the course and the defense are in English). The assistant **answers in
the language the user writes in** (Russian, Kazakh or English).

## D16. Frontend tests: Vitest + Testing Library. Accepted

US21 wants frontend checks in CI. Today `npm test` runs one node script. Add Vitest, @testing-library/react
and jsdom as dev dependencies for new logic (SSE reader, routing guards, formatting, chat reducer). The
existing `scripts/*.mjs` checks keep running.

## D17. OpenAPI. Owner (default: skip)

Deferred in US1. springdoc must support Spring Boot 4.1; adding it now is a dependency risk for little defense
value. Default: skip; the README API table stays the reference. If the owner wants it, add it in WP-6 behind a
`dev` profile only.

## D18. Third-party skills and tool packs. Accepted

The owner allowed installing skills from skills.sh, affaan-m/ecc and aitmpl.com. The global rules require
reading every file of a skill before installing it. The built-in skills already cover what this plan needs
(`frontend-design`, `code-review`, `security-review`, `simplify`, `run`), so nothing extra is installed. If
the implementing agent finds a concrete gap, it audits the specific skill first and reports what it found
before using it.

## D19. Delete my data (US4 deferred). Accepted, low priority

A student can delete their SSPMS account data: synced rows, risk history, alerts, AI conversations and
insights, and the SDU token (revoked first). Interventions written by an advisor reference `users(id)`, so the
user row is kept, deactivated and anonymised ("Deleted student", no email, no SDU ID) instead of deleted, and
the interventions stay for the advisor's record. A later SDU sign-in creates a fresh account. WP-6, only if
time remains.

## D20. The merged plan is the approval the project rules ask for. Accepted (owner request of 19.11.26)

`.agents/AGENTS.md` forbids, without approval, new dependencies, schema changes and edits of
`application.yaml`, `pom.xml`, `package.json`, as well as committing and pushing. The owner asked on 19.11.26
for everything in this plan to be done end to end, on branches, merged when production-ready. So, once this
plan is merged, the changes it lists are approved: the migrations in PLAN.md/AI_ASSISTANT.md, the settings
in `application.yaml`, the dev dependencies Vitest, @testing-library/react and jsdom (D16), commits, pushes, PRs
and merges following D2. Anything **not** listed (another library, a different schema change, a change of
production server files) still needs the owner's yes; record it in this file when given.

## D21. One error contract with machine-readable codes. Accepted

`ErrorResponse` today is `{statusCode, message, errors}` and the frontend turns every error into a plain
`Error(message)`. The plan needs codes (`ACCOUNT_LOCKED`, `AI_UNAVAILABLE`, `AI_LIMIT_REACHED`,
`AI_CONSENT_REQUIRED`, `CONVERSATION_BUSY`) and `retryAfterSeconds`. Add optional `code` and `details` (map)
fields to `ErrorResponse` (additive, old clients unaffected) and an `ApiError` class in `api.ts` carrying
`status`, `code`, `details`. Done as the first step of WP-1.1, because everything after it uses it.

## D22. AI work runs on its own bounded executor. Accepted

`@Async` alone gives no limits. Insight generation and chat streaming run on a dedicated executor (e.g. 2-4
threads, small queue, rejection → `AI_BUSY` 503), separate from the SDU sync workers, so AI can never starve
syncs on the 256 MB production backend. No DB transaction is held while waiting for the model: read the
context in a short read-only transaction, call the model, write the result in a second short transaction. When
the client disconnects or a timeout fires, the upstream model call is cancelled.
