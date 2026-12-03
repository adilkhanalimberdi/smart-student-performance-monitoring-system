# Handoff: frontend redesign (written 04.12.26)

For the session that redesigns the frontend with the owner. It is self-contained: read this first, then the files it
links when a step needs them. Where it differs from older documents, this one wins; the owner's word wins over both.

Start prompt for the new session (paste in the repository root):

```
Read docs/plan/HANDOFF_FRONTEND.md and continue from "First steps". We redesign the whole SSPMS frontend together:
show me directions before you build. Answer me in Russian.
```

## 1. Where the project stands

- SSPMS (shown as SPMS): students' data from SDU (grades, absences, transcript, timetable), an explainable risk score,
  advisor follow-ups, an AI insight and an AI assistant. Students sign in with SDU, staff with a password.
- Production: https://spms.alimberdi.tech. **Every push to `master` deploys.** Defense: **11.12.26**; nothing new after 09.12
  except fixes (ROADMAP.md). The owner's goal is a 100 grade.
- Feature work of US1-US22 is done and on production, US23 (redesign) is the open one. Assistant and insight run on Claude
  Sonnet 5.5; the owner tried the assistant on production on 04.12.26 with a real account and is satisfied (answers 5-7 s,
  text appears while it is written). **AI is closed: do not touch `ai/` without a reason.**
- Tests: 308 backend, 107 frontend (20 files), all green on `master`.

## 2. What the owner wants now

- Redo the frontend **completely**; they do not like it at all. Not a generic CRM, admin template or landing page:
  it should have its own character and look made for this product. Invest in it.
- Skills: remove the design skills in use today and keep one, then make **our own** project skill. The owner named
  "Taste". **Do not install it, or any other skill, yet** (§6).
- Work in dialogue: the owner decides direction, the agent proposes and builds.

Not said yet, ask early (first question block, with a recommended default):

| Question | Recommended default |
|---|---|
| Which sites or apps do they like, which screens here annoy them most? | ask for 2-3 of each |
| May layouts, navigation and page structure change, or only the look? | everything may change; the data and the rules stay |
| Dark theme stays? | yes, both |
| Main demo device | laptop at 1440 px; phone must work |
| Interface language (D15: English) | English stays |
| Name and logo: wordmark only, or a mark? | wordmark plus a simple mark |
| Order of roles | student, then advisor, then admin, login early because the jury sees it first |

## 3. Frontend today

React 19, TypeScript 6, Vite 8, Tailwind 4 (tokens in `frontend/src/style/index.css` as CSS variables and `@theme`),
react-router 7, axios, recharts, lucide-react, react-hot-toast; Vitest + Testing Library. About 7,900 lines without tests.

| Area | Files |
|---|---|
| Routes, guards | `src/App.tsx`, `src/routes.ts` (all URLs), `components/RoleGuard.tsx` |
| Shell | `components/Shell.tsx`, `components/header.tsx` (data chip, bell) |
| Building blocks | `components/ui.tsx`, `list.tsx`, `skeleton.tsx`, `LimitBar.tsx`, `sdu.tsx` |
| AI | `components/AssistantChat.tsx`, `InsightPanel.tsx`, `AiPrivacyNote.tsx`, `SafeText.tsx`, `utils/aiPrivacy.ts` |
| Student | `pages/student/StudentHome.tsx`, `StudentCourses.tsx`, `pages/CoursePages.tsx`, `SchedulePage.tsx`, `StudentPages.tsx` (record, alerts), `AssistantPage.tsx` |
| Advisor | `pages/AdvisorPages.tsx` (list, student page), `pages/advisor/Interventions.tsx` |
| Admin | `pages/AdminPages.tsx` (1,031 lines: overview, students, staff, risk formula) |
| Others | `Login.tsx`, `SduComplete.tsx`, `SettingsPage.tsx`, `NotFound.tsx` |
| Data | `service/*` (one axios client with token refresh), `types/*`, `utils/*` (format, riskText, schedule, record, sdu) |

Weak points already known: the whole app is one 885 kB bundle (266 kB gzip; split by route), `AdminPages.tsx` and
`StudentPages.tsx` hold many pages each, polling everywhere, Inter from Google Fonts, no screenshots or Lighthouse
runs were ever made for the first rework (Phase 3).

The layers below the components are sound: keep `service/`, `types/`, `utils/`, `context/`, `routes.ts` and rebuild `components/`
and `pages/` on top of them.

## 4. Must not break

1. **Meaning.** Absences are the share of classes **missed**, never "attendance"; SDU gives a percentage, never a
   number of classes. Missing is unknown, never 0 ("—" in tables, a sentence in prose). During a term most courses have no grade (letter `IP`); the layout has to
   look right half empty.
2. **The score** comes from the fixed backend formula. The frontend and the AI never compute it (D5).
   Never encode risk by color alone: word or shape too. WCAG AA contrast in both themes.
3. **States.** Every view with data has skeletons shaped like the content, empty and error states, and "syncing",
   "reconnect SDU" and "data out of date" where they apply (`utils/sdu.ts`, `useSduStatus`).
4. **URLs stay valid** (`routes.ts`, old redirects included); role guards; browser Back; filters in the query string.
5. **Assistant:** the notice must be accepted before the first question and names the services; the text of `aiPrivacy.ts` is part of
   the consent (changing what is sent means `NOTICE_VERSION`); answers render only through `SafeText` (no HTML from the model);
   polling every 500 ms while an answer is being written.
6. **CSP** (`frontend/security-headers.conf`): scripts only from the site, fonts from the site or Google Fonts, images from the site and `data:`.
   A font, image or script from another host will be blocked on production but not in `npm run dev`. Prefer self-hosted fonts.
   The SDU Cloudflare bot script needs the nonce: do not touch that line.
7. **Accessibility and phone:** 375 px without sideways scroll, keyboard, visible focus, `prefers-reduced-motion`.
8. **No mock data** in the product. The demo student is the only simulated one and says so in its names.
9. No emojis. Language English, wording rules of `UX_REDESIGN.md` §5.

## 5. What from the old design documents still holds

- `.agents/DESIGN.md` (local, git-ignored): its "enterprise ops" look, the list of prohibitions and the color tokens describe the design the owner
  dislikes. **Treat the look as superseded**; ask before keeping a prohibition. Functional parts (tables for dense data, both themes) are still good advice.
- `UX_REDESIGN.md`: information architecture, page contents and wording are a good starting point and mostly built; the line
  "use the built-in frontend-design skill" and "the visual language of DESIGN.md stays" no longer apply.
- Decisions that bind the frontend: D10 (tokens in localStorage, CSP), D11 (URLs), D14 (paging), D15 (English), D16 (Vitest),
  D20 (dependencies), D21 (error contract), D24 ("based on data from"), D28 (chat polling). See `DECISIONS.md`.

## 6. Skills

Found on 04.12.26:

| Skill | Where | Suggestion |
|---|---|---|
| `frontend-design` (Anthropic plugin) | listed in the session, not in the user's `enabledPlugins`; check `/plugin` | remove or ignore once ours exists |
| `dataviz` | built into Claude Code | keep for charts (risk trend, GPA), it does not set the look |
| `ecc` pack (`frontend-design-direction`, `frontend-patterns`, `design-system`, ...) | plugin cache only, not enabled | leave off |
| artifact design guides, `anthropic-skills:*` | built in | not for the product |

"Taste" is https://github.com/Leonxlnx/taste-skill (MIT; many copies with the same name exist). What its README and
SKILL.md say (read through a summary, the scripts were not read): one skill `design-taste-frontend`, made for **company websites**; product UI
appears only as a fragment on such a page, it is not aimed at dashboards or app screens. It adds a **Stop hook** that runs a script, has many
Node scripts that start headless Chrome and download photos, icons and fonts (some blocked by our CSP). Older variants (`minimalist-ui`,
`high-end-visual-design`, ...) are in `taste-skill-classics`.

Recommendation: do not install it as it is. Write our own `.claude/skills/spms-ui/SKILL.md` after the direction is chosen: the principles worth taking from Taste
(after reading them), our tokens, type scale, component rules, states, the rules of §4 and a check list. No scripts, no hooks. If the owner still wants Taste, read
every file first (global rule), report, and wait for a yes.

## 7. First steps

1. Orient: `git fetch`, `git status`, this file, the top of `LOG.md` entries, `wmux ping` (the owner watches the wmux browser panel; chrome-devtools MCP hangs there,
   use `wmux browser ...`).
2. Run it locally: Docker Desktop, `docker start postgre_db`; backend `cd backend && mvn spring-boot:run` with the variables of the root
   `.env` loaded; `cd frontend && npm run dev`. Demo student: `docs/DEMO_STUDENT.md`. Free ports 8080 and 5173 first: an old process serves old code.
3. Take screenshots of every page (light and dark, 1440 and 375) as the "before" and a list of what is wrong per page.
4. Ask the questions of §2, then propose **2-3 different directions**, each as a real rendered mock of the same two screens (Student Home and the
   advisor's student page) with realistic data, both themes. No generic template look; say what makes each one ours. The owner picks.
5. Write the result down: design tokens, type, spacing, components, page list (`docs/plan/DESIGN_SYSTEM.md`), and the project skill of §6. New decision D32.
6. Build in this order, one branch and PR per step, each deployable on its own:
   (a) tokens, fonts, shell, building blocks, route-level code splitting; (b) login, Student Home, Courses, course page;
   (c) Schedule, Record, Notifications, Assistant, Settings; (d) advisor; (e) admin; (f) polish: motion, empty states, phone, Lighthouse.
   A half-new product is on production between steps, so (a) must already look right on old pages, or collect (a) and (b) in one PR.
7. After it: screenshots for the defence, `sprints/defence-final.md`, README, `docs/SSPMS_user_stories.xlsx` (US23 and its QA results), LOG, status table.

Suggested dates: direction and system by 05.12, student side by 07.12, advisor and admin by 08.12, polish and checks 09.12, rehearsal 10.12.
If time runs short, cut in this order: admin restyle beyond the new tokens, motion, course page extras. Never cut: login, Student Home, Assistant, advisor's student page, both themes.

## 8. Release gate for every PR

Branch from fresh `master`; `npm run lint`, `npm run build`, `npm test` in `frontend` (and `mvn test` if the backend changes; commit only
after they are green, chain with `&&`); browser check at 1440 and 375 px in both themes with screenshots shown to the owner; `/code-review` (medium; high and `security-review`
when auth, tokens, the assistant or the CSP change); PR; `git fetch` and merge `origin/master` (teammates push straight to it); green CI; `gh pr merge N --merge`; watch the
deploy; check the site, health and the pages on production; LOG line; Telegram at the end of a piece of work. Details: `PLAN.md` §0.

## 9. Rules of the owner

- Conventional Commits in English; no AI attribution anywhere; no secrets or personal data in code, logs, commits or messages; never view or print keys.
- Never change the production `.env`, compose file or nginx: give the owner the exact lines. SSH is for read-only checks.
- Never sign in as a real student or ask for SDU passwords. The working SDU connection on production is the owner's own; they check real data themselves.
- No force-push, history rewrite or branch deletion. No migrations are expected for this work.
- Reports to the owner in Russian, short. Files and code in English.
- `master` stays unprotected, no database backup: decided, do not propose again.

## 10. What else is left (not part of the redesign)

| What | State |
|---|---|
| `SPMS_AI_MODEL_ID=gemini-3.5-flash-lite` in the production `.env` | owner; still `gemini-4-hydrogen` on 04.12.26, which returned 503 in every try that day |
| Live fallback answer inside the app | not verified; only unit tests and direct calls |
| E2E with a real account (WP-6.4): US7, US9, US14 real data | owner, agent prepares the checklist |
| Regression suite and `docs/qa/REGRESSION.md` (WP-6.2) | to do, after the redesign so it tests the final pages |
| Defence rehearsal, final screenshots | to do |
| Notification stream, notifications UI, Web Push (WP-5) | proposal: skip 5.3, do 5.1-5.2 only if the redesign is done early; owner decides |
| Delete my data (WP-6.1), OpenAPI (D17) | optional |
| 3 of 4 production SDU connections need the student to sign in again | nothing to fix in code |
| Missing reviews of #44, #47-#51 | frontend ones are closed by the rebuild and its reviews; the backend of #44, #50 and #51 still needs one |
