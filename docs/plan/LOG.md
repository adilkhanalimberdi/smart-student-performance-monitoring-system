# Implementation log

Append-only, newest at the bottom. 2-4 lines per entry: date, work package, PR, what the next session must
know. This is the hand-off between sessions; the status table in [README.md](README.md) is the overview.

---

**19.11.26: plan written.** Audit of master 610dd7e, user stories workbook and production. Nothing implemented
yet. Facts worth knowing: production backend runs with `-Xmx256m` on a 1.9 GB host shared with two other
apps; prod compose and `.env` exist only on the server (`~/projects/spms`); prod has `APP_DEMO_ENABLED=true`
and AI model `liquid/lfm-2.5-2.6b:free`; the host nginx config needs sudo to read.

**19.11.26: owner answers.** AI provider is Google Gemini free tier via the OpenAI-compatible endpoint, model
`gemini-4-hydrogen` (D3); demo simulator stays on prod (D12); dependency/schema/pom/package/application.yaml
changes allowed when safe (D20); merges only through the production release gate (PLAN §0.4). The old
`.env.bak.*` on the server was deleted. No SDU credentials are ever needed (WP-6.4).

**20.11.26: WP-1.1 (PR #36, #37).** Error contract with `code`/`details` (D21), username lockout and a global cap
that only stops usernames that already failed (D23, refines D13), anonymous `/actuator/health` gating the deploy
probe, security headers and a CSP. Production HTML carries a Cloudflare JavaScript Detections inline script: the
CSP has a per-response nonce (`$request_id`) that Cloudflare copies onto it, and `index.html` is `no-store`. In this
session SSH to the server was refused by the permission classifier, so the schema-only dump (§0.4.3) and the
backend log check need the owner to allow `ssh` to the host before the first WP with a migration (WP-1.2).
`git remote set-head origin master` was needed for the security-review skill.

**20.11.26: WP-1.2 (PR #38).** B1, B2 (`risk_computed_at`, V9; caption dates the data, not the calculation, D24),
B5 (demo credits null, also fixed for the existing demo row), B10 alert texts. Schema check: `pg_dump --schema-only`
plus the data of `flyway_schema_history` only (without it Flyway starts at V1), restored into a throwaway
Postgres; the new branch migrates and validates, and the previous release still starts on the migrated schema
(Flyway ignores future migrations). SSH works now (owner allowed it for read-only checks).

**20.11.26: WP-1.4 (PR #39), WP-1.3 (PR #40).** Vitest 5 + jsdom 29 (jsdom 30 needs Node 22.22+); npm 10.9 crashes
on adding vitest (`edgesOut` arborist bug), so the lock file was written with `npx npm@11.21.1`, and `npm ci` on npm
10 installs from it. Frontend Docker builder is Node 22. Routing: course URLs are decoded from the raw pathname
(react-router decodes params twice), detail pages go Back only when opened from inside the app (`FROM_APP` history
state), nginx serves the app for `/student|/advisor|/admin` paths before the static-file regex.

**20.11.26: WP-2.1 (PR #41, #42, US18 PR).** AI gateway (Spring AI 2.0 + openai-java, chat auto-config off), D25
endpoint choice, D26 timeouts after measuring `gemini-4-hydrogen` (thinking eats tokens, 9-76 s per answer), privacy
note shipped one deploy before insights (D4). Production already runs `gemini-4-hydrogen` (O2 done by the owner).
The AI pool is not a Spring bean on purpose: a TaskExecutor bean would replace Boot's default executor that the
`@Async` SDU sync runs on. Insight staleness compares score and level, not `risk_computed_at` (moves every sync).

**20.11.26: WP-4.1, WP-4.2 (feat/assistant).** Owner asked for visible AI first, so the assistant chat went ahead of
the redesign. Chat without SSE (D28): question stored, answer written in the background, page polls. Measured on
local demo data with `gemini-4-hydrogen`: 48 s for the first answer, Russian follow-up answered in Russian with the
earlier turn in mind; advisor summary correct. The night loop stopped at 05:07 when Windows Update rebooted the
laptop; the session-only cron did not survive the reboot. WP-2.4 is on `feat/paging-search` with review findings
(error banner on reload, page past the end, inactive advisors in the filter, 400 for bad query params) to fix.

**23.11.26: WP-4.1/4.2 deployed (PR #44), WP-2.4 (PR #45).** Assistant live on production (V11, chat on). The
review fixes for the chat: Try again only on the newest answer with an attempt number, lost answers judged by the
last change after 10 minutes, daily usage in its own table, polling that waits for the previous response. Paging
review fixes: errors on reload are shown, a page past the end moves back, deactivated advisors stay in the admin
filter, 400 for malformed query values, program search, one name per filter across URL, API and code (`search`,
`isDataStale`, `isRead`, `hasAdvisor`, `sduStatus`, `isActive`). The local `postgre_db` container had disappeared
after the reboot; it was recreated from `docker-compose.db.yaml` on the existing volume, no data lost.

**23.11.26: WP-3.1 (PR #46), WP-3.2-3.4 (PR #47).** Shell on production: SPMS wordmark, data chip, bell, new menus,
§5 formats. Student Home rebuilt around one status block (level, main reason with course and limit, What can I
do?), Needs attention, next class; Courses absorbs Absence limits (old URL redirects) with server course risk;
Record with semester GPA (earned credits counted like the backend) and plan progress; notifications by day.
Advisor student page: risk and freshness under the name, tabs Overview/Courses/Record/Assistant (old tab URLs
redirect). Admin Overview: counters linking to filtered lists, and the US20 lists (access ending within the
3-day reminder window, which the counter already used, not 7 days; failed last syncs) with Sync now. Deviation:
the risk chart colors points by level instead of level bands, because students cannot read the level thresholds
(admin-only config). The wmux browser window was minimized, so no screenshots this time; checks were by DOM.

**23.11.26: WP-3.2/3.4 finished (PR #48, #49), WP-2.2 (PR #50).** Course page with breadcrumbs and the reason for
the course risk; Settings can clear all assistant conversations (daily usage kept); staff name/email edit (US3).
US19: V12 (updated_at, status check, indexes), log per student (open first), resolve with outcome, Follow-ups page
of the advisor's open entries, open count in the roster; only the currently assigned advisor reads or writes.
PR #51 gives the newest notes to the advisor's chat and insight context (§1.5), never to the student's own chat;
the advisor's chat notice, the hint under the note and the students' privacy note say so. Production had no rows in `interventions` before V12 (checked read-only).

**03.12.26: audit, Claude (PR #52), US11/US20 (PR #53), documents.** Audit of server, repository and product: production
healthy; one of four SDU connections works, the others need the student to sign in again. #52: D29, 294 backend and 100
frontend tests, code review (10 findings fixed), security review (no high or medium findings), V13 checked on a
schema copy of production. Not verified: a live Claude answer (no key yet) and a live Gemini answer (Gemini returned 503
on that day). #53: the advisor opens a student's course page, schedule and study plan; D30; code review (10 findings fixed);
checked in the browser on local data. Documents and the workbook updated; workbook results name the test or the date
of the hand check, everything else is "Not run". Owner: master stays unprotected (teammates push), no backup, frontend rework later.
Next: key (O9), model comparison, visual rework, WP-5, WP-6.1/6.2/6.4.

**04.12.26: live Claude, model comparison, prompts.** The owner added the Claude key locally and on the server. Live answers checked
locally through the app: demo student (Russian, English, Kazakh, prompt injection), an advisor about a student, the
insight on request; later questions read the prompt cache while the data does not change. D31: Sonnet 5.5 by default, new prompts and a fuller context, reasoning of
Gemma cut out. An unknown API address now answers 404 instead of 500. Not verified: a live fallback inside the app.

**04.12.26: hand-off.** The owner tried the assistant on production and is satisfied (three answers in the log, 5-7 s, prompt cache read, no
errors). Next is a complete frontend redesign in a new session: HANDOFF_FRONTEND.md. No design skill is installed until the direction is chosen.

**04.12.26: Ledger, steps (a)+(b) (PR #57).** The owner chose direction C · Ledger (D32) and URLs without the role (D33);
the system is in DESIGN_SYSTEM.md. Merged and deployed: Ledger tokens and fonts, the new frame (sidebar, top line,
phone tab bar), role-free URLs with redirects from the old ones, the new student Home (score as a sum, scale with the
formula's thresholds, this term, trend), Courses, the course page and sign-in; each page is its own chunk (first bundle
443 → 231 kB). The dashboard now sends `riskLevels`. Checked on production: sign-in page in both themes, old and new
addresses open. Not checked in a browser: the advisor screens in the new frame (rebuilt in step (d)). Next: step (c),
Schedule, Record, Notifications, Assistant, Settings.

**04.12.26: content centered.** At the owner's request the page column is centered in the space right of the sidebar
(it was pinned to the left, most visible in Settings); Settings and Risk formula keep their narrow column, now centered.

**04.12.26: Ledger step (c), the student's other pages.** Schedule opens with the next class and the week in numbers,
the week is a grid on wide screens and a list by day on phones. Record answers with the GPA; the transcript and study
plan go by semester, passed plan courses folded away, and the page no longer loads recharts. Notifications are grouped
by day with severity as shape and word; the unread count follows alerts as they are opened. Assistant and Settings use
rules instead of boxes. The advisor's Record and Schedule tabs keep the overall GPA and the next class. Checked at 375,
700, 1024 and 1440 in both themes on local demo data. Next: step (d), the advisor.

**04.12.26: Ledger step (d), the advisor.** Students opens with "N of your M students are at high risk" and the medium and
stale counts; level filters with counts, a ruled table from 1280 px and a two-line list below it. The student page has the
name as the headline, the same risk equation and scale the student sees (told about them), then Needs attention and the
trend beside the AI insight, GPA and credits, and the latest three alerts (read-only for the advisor); the other tabs keep
risk and GPA in one line under the name. Follow-ups are dated entries with status and Resolve. recharts is removed.
Checked at 375, 700, 1024 and 1440 in both themes with a local demo advisor and fictional students, removed afterwards.
Next: step (e), the admin.

**04.12.26: Ledger step (e), the admin.** Overview opens with "N of M students are connected to SDU" and names only what
needs the admin (sign in again, not connected, no advisor), then eight counts on rules and the two attention lists with
Sync now. Students has the risk as number, word and shape, the SDU state as a word, a table from 1280 px and a list below
it; sync details open in a dialog. Staff counts by the chosen role ("3 advisors."), role filters are underline tabs. Risk
formula states when a student is at high risk, groups weights, levels and cutoffs in ruled rows and keeps Save in a bar
that says at once why it cannot save; a failed load shows an error instead of default numbers. A shared Dialog keeps Tab
inside, returns focus and leaves a one-time password open on Escape. AdminPages.tsx is split into pages/admin/. Checked at
375, 700, 1024 and 1440 in both themes with a local demo advisor and fictional students, removed afterwards. Next: step
(f), polish and Lighthouse.

**04.12.26: Ledger step (f), polish and Lighthouse.** NotFound and the first load use the Ledger page shape (a skeleton in
the final column, no "Loading" text). The old design's unused parts are gone: Table, TR, TD, CellLink, RiskDot, Badge,
PageHeader, StatsSkeleton and the legacy colour aliases. Lighthouse 13.7 ran on a local production build (gzip, cache
headers, same-origin /api) as student, advisor and admin, mobile and desktop, both themes: performance 98-100,
accessibility, best practices and SEO 100 on every page after the fixes. Fixed on the way: a meta description and
robots.txt, a level-2 heading over Record's semesters, a label for the admin tables' action column, the AI insight's footer
contrast, slightly darker light --fg-3, --risk-low and --risk-medium (and dark --fg-3) so text keeps 4.6:1 on every
background, and skeletons that hold the place of the admin Overview and the Settings AI note so nothing jumps (CLS 0-0.04).

**05.12.26: colour, motion and the intro.** The owner asked for calm colour and smooth motion. Ledger now sets graphite ink on
a warm paper in the light theme and light text on a night blue in the dark one; the sidebar and the phone's bars are a dark
frame in both (graphite chosen by the owner from five light variants, the navy one did not suit the paper). Motion is short
and one-off, transforms and opacity only: pages and their sections rise in, the risk equation and the admin counts count up,
scales and absence tracks grow, the risk line draws itself, tabs, dialogs, the phone menu and the theme switch move softly.
The first open of a tab plays an intro (the mark draws, the panel lifts, about 1.7 s); a reload skips it. Everything is off
under reduced motion. Dialogs now render on the body. Lighthouse on the local production build: 100 / 100 / 100 / 100 on the
checked student and admin pages in both themes, CLS at most 0.03.

**05.12.26: favicon and a steel blue frame.** The old indigo graduation-cap favicon is replaced by the SPMS mark on a tile
(SVG with a light variant for dark tab strips, a 32 px favicon.ico and a 180 px iPhone icon); icon links carry `?v=`
because nginx and Cloudflare cache icons for 6 months. The owner then asked for a blue in the light theme that suits the warm
paper and picked steel blue `#2f4558` from four muted blues; the section rules follow it, and the favicon and the phone
browser bar (`theme-color`, set from the chosen app theme) use it too. The dark theme is unchanged.

**05.12.26: delete my data (US4, WP-6.1).** A comparison of the user stories with the code found every "(Fail)"
test script of the xlsx covered by a passing test (the mark names a negative scenario); what was really left:
delete my data (US4), OpenAPI (US1), the regression checklist, docs and rehearsal (US21) and the real-data checks
(US7, US9). Delete my data is built: Settings → Delete my data, confirmed by typing DELETE; the server deletes
the account and every row about the student in one transaction, then revokes the SDU token in the background
(D19 changed: the advisor's follow-ups go too). Found on the way: a token of a deleted account made every request
a 500; it is now a 401, and tokens carry the account id so a new account under the same username does not
inherit them.

**05.12.26: OpenAPI (US1).** The last deferred test script of US1: springdoc 3.1.1 (built on Spring Boot 4.1)
serves Swagger UI and the OpenAPI JSON (56 paths, bearer Authorize) only with `API_DOCS_ENABLED=true`. The review
caught that tying it to the dev profile was unsafe: dev is also the default profile. Tests check both cases.

**05.12.26: regression checklist and story statuses (WP-6.2 checklist, WP-6.3 statuses).** `docs/qa/REGRESSION.md`
lists every QA scenario of the xlsx per role with the test that covers it (names checked against the code) or
the check by hand. The xlsx: US1, US4 and US23 Done, the scenario results of US1-US10 filled, three Change Log
rows; sprint docs and the defence document follow. Left for US21: the run with a real SDU account and the rehearsal.

**05.12.26: lighter night and a band for the current page (PRs #70, #71).** The owner wanted the main area of the dark
theme a shade lighter (`--bg` #0d121c → #111725, its hover, line and skeleton colours moved with it, every text colour
still at least 4.7:1) and said the small blue square on the current nav item looked like an AI badge. From four
variants they chose a faint band across the sidebar with a 3 px text-coloured bar on its edge. #70 had lightened the
light paper by mistake; #71 puts it back to #f6f4ef.

**05.12.26: calmer pages, instant revisits and Telegram (PRs #72, #73, #74).** From the owner's review: the sync time once
per page, smaller titles, row hovers, no flash of another term in Courses, a schedule without SDU's hours and credits
whose classes light up by course (#72). Pages opened again show their last answer at once and refresh it, from memory
only (D34, #73). Notifications in Telegram through the owner's bot and a webhook (D35, #74); it needs three settings on
the server before it turns on.

**05.12.26: risk chart on hover and a landing under sign-in (PRs #75, #76).** Risk over time marks the nearest point and
shows its score, level, date and change; the schedule's course glow is fainter and its rows show a pointer (#75). `/login`
scrolls on into how SPMS works, who it is for, data handling and FAQ, with a scroll hint and a way back to the form (D36, #76).

**05.12.26: a livelier landing (PR #77).** The owner found the landing too strict: framed, working demos (schedule,
Telegram, assistant, risk chart), words and blocks coming in as you scroll, light behind, slow soft wheel scrolling (D36).
The risk chart's tooltip is compact on phones.

**05.12.26: the landing's own backdrop (PR #78).** Chart lines with travelling light instead of a grid, figures drifting in
the margins, outlined step numbers, rings in the closing panel; FAQ full width beside its heading (D36).

**05.12.26: slower scrolling, entrances that replay, phone widths (PR #79).** The wheel glides about twice as slowly; the
landing's blocks come in again each time you scroll back down; the demos grid can no longer outgrow a phone screen (D36).

**05.12.26: a calmer Home (PR #80).** Onest instead of Bricolage and Plex Sans in the app, lighter and smaller figures,
clearer greys, sentence-case labels, fewer small notes, plain Low, and the SDU warning as a proper notice (D37).

**05.12.26: the risk answer as a box (PR #81).** `RiskSummary` on Home and the advisor's student page: a strip in the
level's colour with icon and name, the sentence, how the score is made, the scale and the actions; a skeleton of the same
shape (D38).

**05.12.26: Golos Text, a column sum, folding semesters (PR #82).** The app font is Golos Text with looser headline
spacing, the risk score is written as a column sum, and semesters on Record fold from their heading (D39).

**05.12.26: a compact equation (PR #83).** "How the score is made" is one line again, numbers with short notes beside
them, instead of the tall column sum (D39 revision).
