# Final push plan (Sprints 6-7, redesign, AI assistant, notifications)

Written on 19.11.26 after a full read of the code on `master` (610dd7e), the user stories workbook and the
production site. It is the single plan for finishing the project before the defense on 11.12.26.

| File | What it is |
|---|---|
| [AUDIT.md](AUDIT.md) | What is left per user story, bugs, security issues, UX problems, with IDs |
| [DECISIONS.md](DECISIONS.md) | Binding decisions (D1-D31) and the ones waiting for the owner |
| [ROADMAP.md](ROADMAP.md) | Order, dependencies, dates, what to cut if time runs out |
| [PLAN.md](PLAN.md) | Work packages: scope, branch, tests, acceptance; §0 is the workflow for every package |
| [AI_ASSISTANT.md](AI_ASSISTANT.md) | Design of the US18 risk insight and the assistant chat |
| [UX_REDESIGN.md](UX_REDESIGN.md) | New navigation, page specs, wording and formatting rules |
| [KICKOFF_PROMPT.md](KICKOFF_PROMPT.md) | Prompt that starts an implementation session |
| [HANDOFF_FRONTEND.md](HANDOFF_FRONTEND.md) | Hand-off for the frontend redesign session (04.12.26); newer than UX_REDESIGN |
| [LOG.md](LOG.md) | Hand-off log between implementation sessions |

## Status

The implementing agent updates this table in every PR (status, PR number, date).

| WP | Title | Branch | Status | PR |
|---|---|---|---|---|
| 1.1 | Error codes, login protection, health check, security headers | `feat/error-codes-login-protection`, `fix/health-check-and-headers` | Done | #36, #37 |
| 1.2 | Correctness fixes (B1, B2, B5, B10) | `fix/data-display` | Done | #38 |
| 1.3 | Real URLs, keyboard rows | `feat/routing` | Done | #40 |
| 1.4 | Vitest setup | `test/frontend-vitest` | Done | #39 |
| 2.1 | AI foundation + US18 insight | `feat/ai-foundation`, `feat/us18-ai-insight` | Done | #41, #42, #43 |
| 2.4 | Paging and search (US16, US17) | `feat/paging-search` | Done | #45 |
| 2.2 | US19 interventions | `feat/us19-interventions`, `feat/ai-intervention-notes` | Done | #50, #51 |
| 2.3 | Advisor parity (US11) | `feat/us11-us20` | Done | #53 |
| 2.5 | US10 semester GPA, US20 lists, US3 edit staff | `feat/ui-student`, `feat/staff-edit`, `feat/us11-us20` | Done | #47, #49, #53 |
| 3.1 | UI shell | `feat/ui-shell` | Done | #46 |
| 3.2 | Student pages | `feat/ui-student`, `feat/ui-course-settings` | Done | #47, #48 |
| 3.3 | Advisor pages | `feat/ui-student` | Done | #47, #50, #53 |
| 3.4 | Admin pages, Settings | `feat/ui-student`, `feat/ui-course-settings`, `feat/staff-edit` | Done | #47, #48, #49 |
| 4.1 | Assistant backend | `feat/assistant` | Done | #44 |
| 4.2 | Assistant UI | `feat/assistant` | Done | #44 |
| 4.3 | Claude through the official SDK, Gemini fallback (owner, 03.12.26) | `feat/claude-gateway` | Done; live answers and the model comparison 04.12.26 (D31) | #52, #55 |
| 4.4 | Complete frontend redesign with the owner ([HANDOFF_FRONTEND.md](HANDOFF_FRONTEND.md)) | one per step | Done (Ledger; colour, motion, intro and favicon 05.12.26) | #57, #59-#62, #64, #65, #66 |
| 5.1 | Notification stream | `feat/notification-stream` | Todo | |
| 5.2 | Notifications UI | `feat/notifications-ui` | Todo | |
| 5.3 | Web Push (stretch) | `feat/web-push` | Todo | |
| 6.1 | Delete my data, OpenAPI (optional) | `feat/us4-delete-my-data`, `feat/us1-openapi` | Done | #67, #68 |
| 6.2 | Regression suite | `docs/regression-and-final-docs` | Checklist done (05.12); role journeys stay with the existing integration tests | #69 |
| 6.3 | Final documentation, xlsx | `docs/regression-and-final-docs` | In review (05.12): statuses, defence doc; user guide left | #69 |
| 6.4 | E2E on production with the owner | - | Todo | |

**Known gaps of "Done" rows (found in the audit of 03.12.26):** no security review for #44 and #51, no code review
for #48-#51 and the advisor and admin parts of #47, no screenshots or Lighthouse runs for Phase 3. They are to be
closed with the visual rework and WP-6.2.

Rows are in build order (2.4 before 2.2 on purpose: it is part of the Sprint 6 deadline).
Statuses: Todo → In progress → In review (PR open) → Done (merged and deployed) / Blocked (reason) / Skipped
(cut per ROADMAP, with the reason).

## Owner actions and decisions

Things only Adilkhan can do or decide. The agent asks when it reaches them and continues with the default in
the meantime.

| # | What | Default until answered | When it is needed |
|---|---|---|---|
| O1 | Change `admin123` in the local `.env` (the server backup was deleted on 19.11.26) | - | now |
| O10 | `SPMS_AI_MODEL_ID=gemini-3.5-flash-lite` in the prod `.env` (D31) | the old fallback model stays | any time |
| O2 | Put the Google AI Studio key and `gemini-4-hydrogen` into the prod `.env` (`SPMS_AI_MODEL_API_KEY`, `SPMS_AI_MODEL_ID`) and the local `.env` (`AI_MODEL_API_KEY`, `AI_MODEL_ID`). Decided: D3 | real-model checks wait | before WP-2.1 QA |
| O3 | Say when the demo simulator should be turned off (D12: it stays for now) | stays on | owner's call |
| O4 | D17: OpenAPI yes/no | yes, only with `API_DOCS_ENABLED` (05.12) | WP-6.1 |
| O5 | ~~Host nginx/Cloudflare must not buffer SSE~~ not needed for the chat: it polls (D28); still relevant for WP-5.1 | - | Phase 5 |
| O6 | Web Push needs VAPID keys in the prod `.env` + compose | skip WP-5.3 | Phase 5 |
| O7 | Real-student checks (US7/US9/US14 data, E2E): the owner runs the agent's checklist in his own browser, or signs in with SDU himself in the agent's browser panel. No credentials are ever shared | agent tests as demo student and staff | week of 24.11, so findings can still be fixed |
| O9 | Done 03.12.26 (owner): ~~Add~~ `ANTHROPIC_API_KEY: ${SPMS_ANTHROPIC_API_KEY:-}` to the backend in the prod compose file and the key to the prod `.env`; the key to the local `.env` as `ANTHROPIC_API_KEY` | Gemini answers alone | before the model comparison |
| O8 | Should `.agents/` (AGENTS.md, DESIGN.md) be committed for the team? | stays local | any time |
