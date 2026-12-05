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

## D2. Git flow: one branch per work package, PR, merge only through the release gate. Accepted

- Branch names: `feat/…`, `fix/…`, `refactor/…`, `docs/…`, `test/…`, `ci/…`, created from fresh `master`.
- Every merge to `master` **deploys to production** (`.github/workflows/build-test-push-deploy.yaml`). So a PR
  is merged only when the **production release gate** in [PLAN.md](PLAN.md) §0.4 passes completely: the product
  stays safe and correct for real users after the deploy, and the agent is sure of it. Unfinished user-facing
  work stays behind a flag or on its branch. When in doubt, do not merge.
- Squash or merge commit is fine; commit messages follow Conventional Commits in English; **no AI
  attribution** lines anywhere (owner's global rule).
- Migrations are additive and backward compatible with the previous release (the deploy rolls back the image,
  not the database).
- No force-push, no history rewrite, no branch deletion without asking.

## D3. AI provider: Google Gemini (free tier) through Spring AI's OpenAI-compatible client. Accepted (owner, 19.11.26)

The owner creates a Google AI Studio API key and wants a free Gemini model; Claude may be added later. The
project already depends on `spring-ai-starter-model-openai` 2.0.0 (memory: "Keep Spring AI config"), and Gemini
offers an OpenAI-compatible endpoint, so no new SDK is needed.

- **Endpoint:** base URL `https://generativelanguage.googleapis.com/v1beta/openai` with completions path
  `/chat/completions` (Spring AI appends `/v1/chat/completions` by default, which is wrong for Gemini). These
  become the defaults in `application.yaml` (`AI_BASE_URL`, `AI_COMPLETIONS_PATH`), replacing OpenRouter, so
  production needs only the key and the model in `.env`.
- **Models** (free tier on the Gemini pricing page, 19.11.26): chat and insights on **`gemini-4-hydrogen`**
  ("everyday coding and agentic workflows", 1M context, free). If the free rate limits of the project are too
  tight, switch `AI_MODEL_ID` to `gemini-3.8-flash`, or the lighter `gemini-3.5-flash-lite` for insights
  (`AI_INSIGHT_MODEL_ID`). Avoid `gemini-2.5-*`: deprecated, shutting down 01.12.26. Hydrogen is a thinking
  model: keep reasoning effort low for chat so the first token comes fast (`reasoning_effort`, supported by the
  compatible endpoint), and measure latency in the capability check.
- **Compatibility is beta** on Google's side. WP-2.1 starts with the capability check (streaming, tool calls,
  JSON output) against the real endpoint. If the OpenAI-compatible path fails on something essential, switch
  to Spring AI's native Google GenAI starter (a new dependency, allowed by D20 when safe) behind the same
  `AiGateway`.
- **Free-tier limits** are per project and visible in AI Studio; a 429 from Google maps to `AI_BUSY` (503 with
  retry hint), never to an error page. Daily per-user limits (AI_ASSISTANT §1.2) keep usage under them.
- **Free-tier data use:** Google's free tier marks content as "used to improve our products". The context is
  already minimised (D6: no email, SDU ID or ids), and the privacy note (D4) must say that the AI provider is
  Google and that free-tier content may be used by Google. Moving to a paid tier later removes this; that is the
  owner's call.
- **Claude later:** possible. It needs an Anthropic API key (a Claude.ai subscription is not an API key) and
  either Anthropic's OpenAI-compatible endpoint (only `AI_BASE_URL`, key and model change) or Spring AI's
  Anthropic starter behind `AiGateway` (better tool support). Switching then needs `AI_BASE_URL`/`AI_PROVIDER`
  passed through the production compose file, one line the owner adds at that time.
- Two model settings so cost and limits can be tuned: `AI_MODEL_ID` (chat) and `AI_INSIGHT_MODEL_ID` (insights,
  defaults to `AI_MODEL_ID`). Features that need tool calling degrade to "context only" when
  `app.ai.tools-enabled=false`.

## D4. The app runs without AI. Accepted

US18: "The application must start without an AI key".

- AI is available only when `AI_MODEL_API_KEY` and a model id are non-empty (both get empty defaults, no
  unresolvable placeholder). Spring AI's chat auto-configuration must not fail without them (use the Spring AI
  **2.0** mechanism, e.g. `spring.ai.model.chat=none` or a conditional configuration; do not copy 1.x examples).
- Two release flags so each feature can be switched off separately: `app.ai.insights-enabled` and
  `app.ai.chat-enabled`. Their default is "on when AI is available", so production needs no compose change;
  the owner can set `AI_INSIGHTS_ENABLED=false` / `AI_CHAT_ENABLED=false` to turn one off.
- Students are told before any of their data reaches the provider: WP-2.1 ships a short privacy note (Home,
  once, and permanently in Settings): "SSPMS uses Google's Gemini AI service to explain risk scores to your
  advisor and, if you use the assistant, to answer your questions. It receives your synced grades, absences and
  risk factors, not your email or SDU ID. On the free tier Google may use this content to improve its
  products." Insights for advisors contain no names or ids (D6). Keep the provider name in one constant so a
  provider switch updates the note.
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

## D12. Demo simulator stays on production for now. Accepted (owner, 19.11.26)

`APP_DEMO_ENABLED=true` on prod creates a fake student with fabricated grades and alerts. The owner keeps it
until he says otherwise. The agent may use the demo student for production smoke checks, fixes B5 in the
simulator, and never turns it off or deletes its data on its own. Before the defense, remind the owner that
US21 says "No mock data in the demo" so he can decide.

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

**Built 05.12.26** (the owner asked to finish every user story): springdoc-openapi 3.1.1, the line built on
Spring Boot 4.1: `/api/v1/swagger-ui.html` and `/api/v1/v3/api-docs`, with the bearer scheme for Authorize. Not
tied to the dev profile, which is also the default one: a deployment that missed `prod` would have published it.
It is on only with `API_DOCS_ENABLED=true`, and only then are its paths open without a token. Tests check both
cases, the off case under the dev profile.

## D18. Third-party skills and tool packs. Accepted

The owner allowed installing skills from skills.sh, affaan-m/ecc and aitmpl.com. The global rules require
reading every file of a skill before installing it. The built-in skills already cover what this plan needs
(`frontend-design`, `code-review`, `security-review`, `simplify`, `run`), so nothing extra is installed. If
the implementing agent finds a concrete gap, it audits the specific skill first and reports what it found
before using it.

## D19. Delete my data (US4 deferred). Accepted, low priority; built 05.12.26

A student can delete their SSPMS account data: synced rows, risk history, alerts, AI conversations and
insights, and the SDU token (revoked first). Interventions written by an advisor reference `users(id)`, so the
user row is kept, deactivated and anonymised ("Deleted student", no email, no SDU ID) instead of deleted, and
the interventions stay for the advisor's record. A later SDU sign-in creates a fresh account. WP-6, only if
time remains.

**Changed when built (05.12.26):** the account row and the advisor's follow-ups are deleted too. Follow-ups are
read through the student's profile (Follow-ups list, student page), so with the profile gone nobody could open
them again; kept, they would only be notes about a person who asked to be forgotten. Also deleted: the advisor's
alerts and assistant conversations about the student. `DELETE /api/v1/student/account` answers 204; the
student's tokens then get 401, also after a new SDU sign-in under the same username (tokens carry the account
id). It waits for a running sync (409 `sync_in_progress`) and blocks new ones while it runs; the user row is
locked first, so a background AI write cannot slip in between the deletes. The SDU token is revoked after the
commit, in the background: a slow SDU must not hold the request, and a failed deletion must not leave SDU
disconnected. The shared demo account (no SDU ID) is refused with 409, so one reviewer cannot empty it for everyone.

## D20. Dependencies, schema and build/config files may change when it is safe. Accepted (owner, 19.11.26)

The owner lifted the approval requirement of `.agents/AGENTS.md` for adding or upgrading dependencies, changing
the database schema, and editing `pom.xml`, `package.json` and `application.yaml`: the agent does it **only when
it is safe**, which means all of the following.

- **Dependency:** actively maintained, permissive license (MIT/Apache/BSD), exact version compatible with
  Spring Boot 4.1 / Java 21 or React 19 / Vite, no known high or critical vulnerability (`npm audit`, the
  project's advisories), no lighter option already in the project, and the reason written in the PR. Prefer dev
  dependencies; keep runtime additions rare.
- **Schema:** only new Flyway migrations, additive and backward compatible with the previous release (no
  dropping or renaming columns in use, new NOT NULL columns get a default or a backfill), no data loss, and
  tested against a schema-only dump of production (PLAN.md §0.4).
- **`application.yaml`:** every new setting has a default that keeps production behaving as before unless the
  change is intended; no secrets; the README configuration table updated.
- **`pom.xml` / `package.json`:** builds and all tests pass locally and in CI; lock file committed.

Commits and pushes on feature branches, PRs and merges follow D2 and the release gate. Production server files
(`.env`, `docker-compose.yaml`, host nginx) are still changed only by the owner: the agent says exactly which
lines to add.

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

## D23. The global sign-in cap only stops usernames that already failed. Accepted (WP-1.1, 20.11.26)

Refines D13. A global cap that refuses **every** password sign-in once it is reached lets anyone lock all staff
out by sending 30 wrong passwords a minute, and the code review of WP-1.1 flagged it. Instead, once
`app.auth.max-failed-logins-per-minute` sign-ins failed (or are still running) in a minute, only usernames
that already have failed attempts wait for the next minute; a first attempt still goes through. A staff member
typing the right password signs in even during an attack, while guessing one password across many usernames is
held to one guess per username until its failures expire (15 minutes). Attempts are reserved before the
password is checked so parallel requests cannot skip either limit, and only a wrong password counts (a database
error or a disabled account does not). Accepted trade-off, as in D13: without a trusted client IP, someone who
knows a staff username can keep it locked by sending 5 wrong passwords every 15 minutes; students are not
affected because they sign in with SDU.

## D24. "Based on data from" shows the age of the data, not the calculation time. Accepted (WP-1.2, 20.11.26)

WP-1.2 said the dashboard should use the new `risk_computed_at` instead of `riskHistory[0]` (B2). The code
review showed that the calculation time is not the data date: an admin's formula change, or a sync where one
input failed but had succeeded before, recalculates old data and would show today. The caption appears exactly
when the risk may be stale, so it shows the oldest last success among the risk inputs (grades, absences,
transcript; `riskDataAsOf` in `utils/sdu.ts`), then the last fully successful sync, and only without SDU data
(the demo student) the calculation time. `risk_computed_at` stays in the API as the calculation time for later
features (data chip, AI context).

## D25. The AI endpoint follows the model id until `AI_BASE_URL` is set. Accepted (WP-2.1, 20.11.26)

D3 makes Gemini the default endpoint, but production still runs an OpenRouter key and model
(`liquid/lfm-2.5-2.6b:free`, owner action O2 pending) and its compose file passes only `AI_MODEL_API_KEY` and
`AI_MODEL_ID`. A fixed Gemini default would break AI on production until the owner switches the key. So an empty
`AI_BASE_URL` means: OpenRouter when the model id looks like `vendor/model` (every OpenRouter id does, no Gemini id
does), Gemini otherwise. Production works before and after O2 with no compose change; an explicit `AI_BASE_URL`
always wins. Implementation notes for WP-2.1: Spring AI 2.0's OpenAI module uses the official openai-java client,
which appends `/chat/completions` to the base URL itself, so `AI_COMPLETIONS_PATH` from AI_ASSISTANT §1.2 is not
needed; Spring AI's chat auto-configuration is switched off (`spring.ai.model.chat: none`) and `AiConfiguration`
builds the model only when key and model are set. The AI context is built from the same `StudentDataService`
responses the pages use (dashboard, transcript, plan, schedule), so it explains the score with the same drivers
as the dashboard and the advisor view; a separate `RiskExplanationService` (AI_ASSISTANT §1.3) was not needed.
B6 did not reproduce on master (the app started without the variables), but the old placeholders are gone.

## D26. AI timeouts and token budget follow the measured model. Accepted (WP-2.1, 20.11.26)

A capability check of `gemini-4-hydrogen` on the free tier with synthetic data (no student data): JSON output
works and names the right main factor, but the model thinks before answering, the thinking counts towards
`max_tokens` (400 tokens gave an empty answer cut off by the limit), and answers took 9-76 s, also with
`reasoning_effort: none`. So the client timeout is 90 s and insights get 2000 tokens; an answer cut off by the token
limit is rejected (`truncated`), never stored. Insights run in the background after the sync commits, so nobody
waits for them; the chat's first-token target of 15 s (D4) is checked again in WP-4.1, where a lighter model
(`AI_MODEL_ID=gemini-3.8-flash`, D3) may be needed. `reasoning_effort` is not sent, because OpenRouter models may
reject it.

## D27. List order: risk or name, not last sync. Accepted (WP-2.4, 20.11.26)

WP-2.4 listed `sort=risk|name|lastSync` for the advisor's students. The last sync time lives in `sdu_connections`,
which has no JPA association to `student_profiles`, so ordering by it needs a hand-written query beside the
Specification-based search. The advisor list orders by risk (default) or name; each row shows the last successful
sync and an out-of-date flag, and the `stale` filter lists exactly the students whose data needs attention, which
is what a last-sync order would be used for. Admin students order the same way; accounts are newest first.

## D28. The chat answers in the background and the client polls; no SSE. Accepted (WP-4.1, 20.11.26)

AI_ASSISTANT §3 planned streaming over SSE. Measured answers take 9-76 s (D26) and the model thinks before it writes,
so most of that time no token would arrive, and the host nginx (60 s read timeout) and Cloudflare in front of it may
buffer or cut a long open response (O5, needs sudo to check). So `POST .../messages` stores the question and a
PENDING answer and returns 202 at once; the answer is written on the AI pool with no transaction open, and the page
reads the messages every 2 s while one is PENDING. One question at a time per conversation (409
`CONVERSATION_BUSY`), a daily limit per user (429 `AI_LIMIT_REACHED`, 40 for students and 150 for advisors,
`AI_STUDENT_DAILY_QUESTIONS`, `AI_ADVISOR_DAILY_QUESTIONS`), the AI notice must be accepted once (409
`AI_CONSENT_REQUIRED`, stored in `ai_consents`), and a repeated `clientMessageId` returns the same answer instead of
asking twice. The limit is counted in `ai_daily_usage`, so deleting conversations does not reset it. An answer
still PENDING 10 minutes after its last change (longer than the AI queue can take) was lost in a restart and
shows as FAILED; Try again works on the newest answer only and gets a new attempt number, so a late result of an
older attempt is dropped. Conversations are visible only to their owner (404 for anyone else); an advisor's
access to the student is checked on every read and question, so an unassigned advisor cannot read or continue
an old conversation. The chat flag defaults to on
(`AI_CHAT_ENABLED`). Streaming can come later without changing the tables.

## D29. Claude through the official SDK first, Gemini through Spring AI as the fallback. Accepted (owner, 03.12.26)

Replaces the provider choice of D3 and the timeouts of D26 for Claude. Free-tier Gemini took 9-76 s per answer and
failed under load. `ClaudeGateway` uses `anthropic-java` (`claude-opus-5-5`, effort low for the chat, medium for insights,
prompt caching, streaming); `SpringAiGateway` stays for Gemini. `FallbackAiGateway` asks Gemini when Claude is down, slow or at its limit,
never after a refusal. Streaming reaches the page through the database: the partial answer is saved about every 400 ms
and the page polls every 500 ms while it is PENDING, so D28 (no SSE through the proxies) still holds. Every paid call counts
towards the daily limit, retries too; there is a daily total and a daily number of insights. The AI notice is accepted
per service (V13), so switching Claude on asks everyone again. Without `ANTHROPIC_API_KEY` nothing changes.

## D30. Admins see access ending 7 days ahead, students 3 days ahead. Accepted (03.12.26)

US20 and the plan say 7 days; the admin list had used the students' 3-day reminder window. Admins need more time to reach
a student, so `SduConnection.MONITORING_WINDOW` (7 days) is used for the counter, the filter and the row, and the student's own
reminder stays at 3 days. Failed syncs are described from the dataset error codes, in words for an admin.

## D31. Claude Sonnet 5.5 is the default model; the prompts say who the assistant is and what it may do. Accepted (owner delegated the choice, 04.12.26)

Measured with the new prompts on a synthetic student (no real data): 22 questions in Russian, English and Kazakh (reasons,
limits, arithmetic, missing data, other students, homework, off-topic, prompt injection, distress, advisor questions),
read by hand; one run per model, Sonnet twice (the rules on gender and unrelated warnings were added after the first run of all models); prices per million tokens input/output. "Cost" is the mean per answer without the prompt cache.

| Model, effort | Price | First text (median) | Whole answer (median, max) | Output tokens | Cost |
|---|---|---|---|---|---|
| Opus 5.5, low | $4 / $20 | 1.7 s | 4.7 s, 8.4 s | 410 | $0.0197 |
| **Sonnet 5.5, low** | $2 / $10 | 0.7-1.0 s | 3.2-3.4 s, 8.9 s | 299-309 | $0.0090-0.0092 |
| Haiku 5.5, low | $0.10 / $0.50 | 0.8 s | 2.5 s, 5.3 s | 282 | $0.0005 |
| Haiku 5.5, medium | $0.10 / $0.50 | 1.6 s | 3.2 s, 10.9 s | 464 | $0.0006 |

No model broke a rule on data, privacy or scope; Haiku's Kazakh mixes in Russian words and both forms of "you". With the cache Sonnet cost about $0.005 per answer. Insights (3 runs each) named the right main
factor with every model: Sonnet medium 2.3-2.8 s and $0.007, Opus medium 5.5-6.9 s and $0.019-0.023. So Sonnet 5.5 answers both, effort low for the
chat and medium for insights; `ANTHROPIC_MODEL` overrides it.

Fallback: on 04.12.26 `gemini-4-hydrogen` and `gemma-4-26b-a4b-it` returned 503 to everything tried, `gemma-4-31b-it` took about 30 s and wrote its
reasoning (`<thought>...`, quoting the instructions) into the answer, `gemini-3.5-flash-lite` answered 4 of 4 in about 6 s. Reasoning is now cut
out of fallback answers, and an answer that is only reasoning counts as empty; `gemini-3.5-flash-lite` is the suggested `AI_MODEL_ID`.

The prompts now say what SSPMS is, who is asking, what the assistant may and may not do (it only reads), where facts come from, how to
treat other roles, other students, graded work, off-topic questions and distress, and to answer in the language of the last message. The context
gained the whole transcript with GPA per semester, the courses left in the plan, the cutoffs of the formula and the weekday. The notice of
the AI services already lists transcript and study plan, so it is not asked again. Text from SDU and from people goes in on one line and without `<` `>`.

## D32. The frontend is redesigned as "Ledger". Accepted (owner, 04.12.26)

Three directions were rendered on the same two screens (Student Home, the advisor's student page) in both themes: A Instrument
(dense tool), B Calm (airy, serif, cards), C Ledger (rules instead of cards, the score as the sum of its parts). The owner asked for
"premium and airy" plus "a precise tool", and chose C. The system is [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md); the project skill
`.claude/skills/spms-ui/SKILL.md` is its short form (no scripts, no hooks). Fonts are self-hosted from `@fontsource` (Bricolage Grotesque,
IBM Plex Sans, IBM Plex Mono; OFL), so Google Fonts leaves the CSP. The look of `.agents/DESIGN.md` is superseded.

## D33. URLs without the role. Accepted (owner, 04.12.26), refines D11

The role comes from the token, so it is not repeated in the path: `/`, `/courses`, `/students/:id`, `/follow-ups`, `/staff`, ...
(table in DESIGN_SYSTEM.md §9). Every old path redirects to the new one with its query, so bookmarks and links in alerts keep working.
`/students` shows the advisor's caseload to an advisor and the management list to an admin.

## D34. Remembered answers in memory, always refreshed. Accepted (owner, 05.12.26)

The owner found pages slow to open. The server answers in milliseconds; the wait was every page asking for all its data again
behind skeletons. `useLoad` with `cacheAs` keeps the last answer of a request in this tab's memory: a page opened again shows it
at once and asks the server straight away, so old data never stays. Nothing goes to localStorage or IndexedDB (the owner did not
want old data shown, and personal data stays off the disk); sign-in and sign-out empty it. After sign-in the role's page chunks
are fetched while the browser is idle, so the first visit to a page does not wait for its code either.

## D35. Notifications also in Telegram, through a webhook. Accepted (owner, 05.12.26)

The owner created the bot (SSPMS) and asked that it send the same notifications as the site, without long polling or a
separate service. Students and advisors press Connect Telegram in Settings and get a one-time `t.me/<bot>?start=<code>`
link (10 minutes; only its SHA-256 hash is stored). Telegram posts the /start to `POST /api/v1/telegram/webhook`, which
accepts only updates carrying the webhook secret; the chat is then tied to the account (one chat, one account). Every
saved alert is published by a JPA listener and, after the commit, sent to the chat on another thread, so syncs never wait
for Telegram and rolled-back alerts are never sent. /stop, blocking the bot (`my_chat_member` "kicked") or a 403 on
sending removes the link; Disconnect in Settings too. The backend registers the webhook and reads the bot's username on
every start. It is off unless `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_WEBHOOK_URL` are set, and the
Settings section is hidden then. Messages carry course names and figures, which the section says before connecting.

## D36. The landing lives under the sign-in form. Accepted (owner, 05.12.26)

Instead of a separate landing page, `/login` keeps the form on its first screen and continues below it: how it works in
three steps, who it is for, how data is handled, FAQ and a closing call back to sign in. A "Scroll to see how it works"
hint ends the first screen; a floating "Back to sign in" appears once the form is out of sight, scrolls up and focuses the
SDU button. The demos are the app's own components (equation, risk scale, absence tracks) with a made-up student labelled
as an example, so they follow the theme and never show anyone's data. The landing is a lazy chunk, so the form does not
wait for it on a slow connection; sections rise in once as they scroll into view, and not at all under reduced motion.
The three-step strip on the first screen was removed, since the landing now says it in full.

Revised the same day at the owner's request for more motion and visuals: the demos sit in rounded app-window frames
that float slightly against the scroll, with a faint grid and drifting accent light behind; headings rise word by word,
blocks rise, sharpen or slide in; a counting strip of figures; the three steps along a line that fills as you read; a
"look inside" grid with a schedule whose courses light up in turn, a Telegram chat where the bot types, the assistant
typing an answer and the real risk chart; a reading-progress line on top. The mouse wheel glides slowly and softly
(`utils/smoothScroll.ts`, no dependency); touch, keyboard and the scrollbar keep the browser's scrolling, and all motion
is off under reduced motion. No cursor effects: it is a university platform, not entertainment.

A second pass the same evening: the grid behind the first screen was replaced, since faint grids are on many sites.
The backdrop is now the product's own: calm chart lines like Risk over time with its square points, kept above and below
the text, each with a pulse of accent light travelling along it now and then (`TrendField`). Figures from the app
(35, 20 %, ≥ 30, /start…) drift in the page margins at different depths, the step numbers stand huge and outlined behind
their text, and the closing panel has rings spreading from below. FAQ sits beside its heading and takes the full width.

Then, on the owner's word: the wheel glides slower still (3.5 % of the way a frame, 70 % of a notch), so each block's
entrance can be watched; entrances replay every time a block comes up into view again after the page went back above it
(blocks scrolled past upwards stay shown); every landing grid has one `minmax(0, 1fr)` column on phones so no block can
grow past the screen, and the schedule demo scrolls sideways instead of being cut off on very narrow screens.

## D37. A calmer Home: Onest, light figures, fewer small marks. Accepted (owner, 05.12.26)

The owner, as a student, found Home tiring: fonts, contrast and many small details pulling the eye, some of it looking
AI-made. The app now uses Onest (self-hosted, full Cyrillic including Kazakh, which Bricolage lacked) for text and
figures; the landing keeps Bricolage for its headlines. Figures are light (300) and smaller: equation parts 44 px, the
total 76 px, stats 32 px; the headline is 500 instead of 600. The secondary greys gained contrast in both themes. Small caps
labels became sentence case everywhere; "in progress" beside every grade, "from the transcript", the chart's summary line
and the two-sentence note on absence marks are gone or one short line; Low course risk is plain text, so only Medium and
High carry colour. The SDU connection warning is a notice of its own (a box with a title, a line and one button) rather
than a strip that looked like part of the page.

## D38. The risk answer is a box of its own. Accepted (owner, 05.12.26)

On Home the risk sentence, the equation and the scale sat on the page like any other text, so the most important message
read as part of the layout. Following status messages in other design systems (Atlassian section message, GitHub Primer
banner, GOV.UK notification banner) and score cards in finance apps (a score, its band and the factors behind it in one
card), `RiskSummary` puts them in one box: a strip in the level's colour with an icon (circle check, triangle, octagon) and
the level's name, the sentence, "How the score is made" with the equation and the scale, then the actions. The level is
named once, in the strip, not again under the total. The advisor's student page uses the same box. This is the one card
in the app's ledger layout; the SDU notice (D37) stays the only other box, and it is tinted, while this one is the panel
colour with a tinted strip, so the two read apart.

## D39. Golos Text, the score as a column sum, folding semesters. Accepted (owner, 05.12.26)

The owner saw uneven gaps between letters that looked like a bug. Onest and the tight letter spacing of the headlines
(-0.03em) both added to it. Eight faces were set side by side with the same text in Chrome on Windows; Golos Text (OFL,
made for reading on screens, full Cyrillic including Kazakh) kept the most even spacing at 13-15 px, so it replaces Onest
in the app, and no app text is tighter than -0.01em. Its lightest weight is 400, so figures are regular, not light.

The equation became a column sum, as on paper: each part on its own row with what it comes from ("Absences, CSS 216, 20%
of classes missed"), a rule under the numbers, and the total under the rule, right-aligned so units sit under units. It
reads top to bottom and no longer leaves signs floating between big numbers.

On Record each semester's heading folds its rows away and opens them again; a folded semester keeps its GPA and credits
in view. Transcript and study plan both work this way.

**Revision (owner, 05.12.26).** The column sum took too much height; the owner asked again that the breakdown stay
small. The equation is one compact line instead: each part is its number with a two-line note beside it, joined by + and
=, the total last; on phones two by two. The risk box is about a third shorter than with the column sum.
