# Roadmap - Sprints 3 to 7

Source: `docs/SSPMS_user_stories.xlsx` (re-planned 09.10.26 for SDU Platform data; team workload rebalanced 06.12.26). Owners and estimates
follow the workbook. Status reflects the code on `master` on 06.12.26.

## Schedule and load

| Sprint | Deadline | Theme | Stories | Points |
|---|---|---|---|---|
| 1 | 18-20.09.26 | Authentication, roles & staff accounts | US1-3 | 16 |
| 2 | 02.10.26 | Connect SDU: sign-in, data sync, advisor assignment | US4-6 | 14 |
| 3 | 16.10.26 | Student academic views & background sync | US7-9 | 16 |
| 4 | 30.10.26 | Transcript, course detail & absence limits | US10-12 | 11 |
| 5 | 13.11.26 | Risk engine | US13-15 | 23 |
| 6 | 27.11.26 | Advisor dashboard, alerts & AI insights | US16-18 | 21 |
| 7 | 11.12.26 | Interventions, sync monitoring, integration & defense | US19-23 | 32 |
|  |  | **Total** |  | **133** |

Several later stories were built during the Sprint 2 rewrite because the SDU data made them cheap (the
data views) or required rewriting them anyway (the risk engine). Those sprints now focus on hardening,
tests and the remaining gaps listed below.

## Sprint 3 - Student Academic Views & Background Sync (16.10.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US7 Grades & absences by term | Asset Kozhan | 5 | Done | - (grades, letter grades, pass/fail courses and absences by term) |
| US8 Background sync & token lifecycle | Nurkanat Bagdatuly | 8 | Done | - (nightly job hardened, 5xx retried with backoff, sync duration logged; per-dataset sync state with retry of only what failed) |
| US9 Weekly timetable | Nurkanat Bagdatuly | 3 | Done | - (weekly timetable grid and phone list, Russian/Kazakh/numeric weekday parsing, next class highlight) |

## Sprint 4 - Transcript, Course Detail & Absence Limits (30.10.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US10 Transcript & study plan | Nartay Zhaksybay | 3 | Done | - (GPA per semester) |
| US11 Course detail view | Asset Kozhan | 5 | Done | - (students and their advisors open the same course page) |
| US12 Absence limit tracker | Nurkanat Bagdatuly | 3 | Done | - (crossing the warning or critical absence cutoff in a course sends the student and advisor one alert per course and term) |

## Sprint 5 - Risk Engine (13.11.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US13 Admin configures risk thresholds | Nursat Manarbekuly | 5 | Done | - (saving the settings rescores every computed student at once, without alerts) |
| US14 Automatic risk calculation | Adilkhan Kerimshe | 13 | Done | `grade` confirmed on real data: SDU's final Total out of 100, empty while a course is in progress (see README, Risk score). Defaults kept: they follow SDU's letter scale |
| US15 Student dashboard: trend & risk | Nartay Zhaksybay | 5 | Done | - (a "What affects the risk" panel lists each part of the score, largest first, with its course) |

## Sprint 6 - Advisor Dashboard, Alerts & AI Insights (27.11.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US16 Advisor risk-sorted dashboard | Nartay Zhaksybay | 8 | Done | - (search by name or student ID, level and out-of-date filters, risk or name order, pages of 20; each row shows the main risk factor, trend and data freshness) |
| US17 Automated risk alerts | Nursat Manarbekuly | 5 | Done | - (alerts on a rising level and on absence cutoffs; mark as read, mark all as read, unread badge in the menu; paged alerts with unread filter; optional Telegram bot notifications) |
| US18 AI-generated risk insight | Adilkhan Kerimshe | 8 | Done | - (Claude, with Gemini as the fallback; generated after a sync changes the level or on request, explains the stored score with its largest part first plus one next step, never changes it; app runs without an AI key; students see which AI service gets their data) |

## Sprint 7 - Interventions, Sync Monitoring, Integration & Defense (11.12.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US19 Advisor intervention log | Nartay Zhaksybay | 3 | Done | - (log per student, resolve with an outcome, list of open follow-ups; only the current advisor) |
| US20 SDU sync monitoring for admins | Nurkanat Bagdatuly | 5 | Done | - (overview counters and lists: access ending within 7 days, failed syncs with the reason in words; per-student status, per-dataset detail with Sync now) |
| US21 Integration, regression, docs & demo | Asset Kozhan | 8 | Done | - (322+ backend tests, 174+ frontend tests, regression checklist per role in `docs/qa/REGRESSION.md`, final docs and defense demo ready) |
| US22 AI study assistant | Adilkhan Kerimshe | 8 | Done | - (Claude Sonnet 5.5 with Gemini fallback; evaluated on 22 benchmark questions; consent notice, polling chat, daily rate limit) |
| US23 Interface redesign | Nursat Manarbekuly | 8 | Done | - (Ledger design on every page, both themes, 375 px, interactive landing page under sign-in, Golos Text, RiskSummary card, folding semesters; Lighthouse 100/100/100/100) |

## Dependencies

```
US5 (SDU sign-in + sync) -> every data view (US7, US9, US10, US11, US12)
US6 (advisor accounts from SDU) -> US16, US17, US19
US5 -> US14 (risk needs synced grades/absences/transcript) -> US15, US16, US17
US14 + US17 (level changes) -> US18 (AI insight on a change)
US6 (advisor assignment) -> US16, US17 (advisor alerts), US19
US8 (sync lifecycle) -> US20 (monitoring)
```

## Standing technical work

- Keep [docs/ERD.md](../docs/ERD.md) in sync with every migration.
- Frontend lint, build and unit tests run in CI; the browser checks (`npm run test:ui`) still run locally only.
- Never add mock data: the system shows only what SDU returns, with its `fetched_at`.
