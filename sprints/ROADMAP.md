# Roadmap - Sprints 3 to 7

Source: `docs/SSPMS_user_stories.xlsx` (re-planned 09.10.26 for SDU Platform data). Owners and estimates
follow the workbook. Status reflects the code on `master` on 29.10.26.

## Schedule and load

| Sprint | Deadline | Theme | Stories | Points |
|---|---|---|---|---|
| 1 | 18-20.09.26 | Authentication, roles & staff accounts | US1-3 | 16 |
| 2 | 02.10.26 | Connect SDU: sign-in, data sync, advisor assignment | US4-6 | 14 |
| 3 | 16.10.26 | Student academic views & background sync | US7-9 | 16 |
| 4 | 30.10.26 | Transcript, course detail & absence limits | US10-12 | 11 |
| 5 | 13.11.26 | Risk engine | US13-15 | 23 |
| 6 | 27.11.26 | Advisor dashboard, alerts & AI insights | US16-18 | 21 |
| 7 | 11.12.26 | Interventions, sync monitoring, integration & defense | US19-21 | 16 |
|  |  | **Total** |  | **117** |

Several later stories were built during the Sprint 2 rewrite because the SDU data made them cheap (the
data views) or required rewriting them anyway (the risk engine). Those sprints now focus on hardening,
tests and the remaining gaps listed below.

## Sprint 3 - Student Academic Views & Background Sync (16.10.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US7 Grades & absences by term | Asset Kozhan | 5 | Done | QA pass against real SDU data (letter grades, P/F courses) |
| US8 Background sync & token lifecycle | Adilkhan Kerimshe | 8 | Done | Nightly job hardened, 5xx retried with backoff, sync duration logged; per-dataset sync state with retry of only what failed |
| US9 Weekly timetable | Nursat Manarbekuly | 3 | Done | Check weekday/time formats SDU actually sends |

## Sprint 4 - Transcript, Course Detail & Absence Limits (30.10.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US10 Transcript & study plan | Nartay Zhaksybay | 3 | Done | GPA per semester row |
| US11 Course detail view | Adilkhan Kerimshe | 5 | Done | QA pass against real SDU data |
| US12 Absence limit tracker | Asset Kozhan | 3 | Done | - (crossing the warning or critical absence cutoff in a course sends the student and advisor one alert per course and term) |

## Sprint 5 - Risk Engine (13.11.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US13 Admin configures risk thresholds | Nursat Manarbekuly | 5 | Done | - (saving the settings rescores every computed student at once, without alerts) |
| US14 Automatic risk calculation | Adilkhan Kerimshe | 13 | Done | `grade` confirmed on real data: SDU's final Total out of 100, empty while a course is in progress (see README, Risk score). Defaults kept: they follow SDU's letter scale |
| US15 Student dashboard: trend & risk | Nartay Zhaksybay | 5 | Done | - (a "What affects the risk" panel lists each part of the score, largest first, with its course) |

## Sprint 6 - Advisor Dashboard, Alerts & AI Insights (27.11.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US16 Advisor risk-sorted dashboard | Asset Kozhan | 8 | Done | - (search by name or student ID, level and out-of-date filters, risk or name order, pages of 20; each row shows the main risk factor, trend and data freshness) |
| US17 Automated risk alerts | Nursat Manarbekuly | 5 | Done | - (alerts on a rising level and on absence cutoffs; mark as read, mark all as read, unread badge in the menu; every alert reachable through pages, unread filter) |
| US18 AI-generated risk insight | Adilkhan Kerimshe | 8 | Done | - (Gemini via its OpenAI-compatible API; generated after a sync changes the level or on request, explains the stored score with its largest part first plus one next step, never changes it; app runs without an AI key; students see which AI service gets their data) |

## Sprint 7 - Interventions, Sync Monitoring, Integration & Defense (11.12.26)

| Story | Owner | Pts | Status | Remaining |
|---|---|---|---|---|
| US19 Advisor intervention log | Nartay Zhaksybay | 3 | Planned | Entity/service/controller on the existing `interventions` table, create/list/resolve, UI in student detail |
| US20 SDU sync monitoring for admins | Asset Kozhan | 5 | Done | - (overview counters incl. access ending within 3 days, per-student status, expiry date, failed datasets, per-dataset detail with Sync now) |
| US21 Integration, regression, docs & demo | Adilkhan Kerimshe | 8 | Planned | End-to-end run with a real SDU account, frontend tests in CI, final docs, defense rehearsal |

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
- Replace the `useState` page switch with real routes (react-router is installed) for deep links.
- Frontend lint, build and unit tests run in CI; the browser checks (`npm run test:ui`) still run locally only.
- Never add mock data: the system shows only what SDU returns, with its `fetched_at`.
