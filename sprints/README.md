# Sprints

Planning and status documents for the Smart Student Performance Monitoring System. The story definitions live in `docs/SSPMS_user_stories.xlsx`; these files record what the code actually does against them.

| File | Contents |
|---|---|
| [SPRINT_1.md](SPRINT_1.md) | Sprint 1 audit: what is done, what is missing, follow-up backlog |
| [SPRINT_2.md](SPRINT_2.md) | Sprint 2 audit and work plan (current sprint) |
| [ROADMAP.md](ROADMAP.md) | Map of Sprints 3-7: stories, existing code, remaining work, dependencies |

## Status at a glance (2026-10-01)

| Sprint | Deadline | Theme | Status |
|---|---|---|---|
| 1 | 18-20.09.26 | Auth, roles, admin provisioning | Mostly done; 3 gaps + 1 rule violation (see SPRINT_1.md) |
| 2 | 02.10.26 | Courses, offerings, enrollment | Happy paths done; validation, edit, ECTS, filters missing |
| 3 | 16.10.26 | Assignments & gradebook | Teacher side partly built early; weights rule and student view missing |
| 4 | 30.10.26 | Attendance | Teacher marking partly built early; student view missing |
| 5 | 13.11.26 | Risk engine | Hard-coded formula exists; configurable engine and snapshots missing |
| 6 | 27.11.26 | Dashboards, alerts, AI | Schema only; student and advisor pages are empty shells |
| 7 | 11.12.26 | Interventions, finalization, demo | Schema only |

## Top issues to fix first

1. Business-rule errors return HTTP 500 with no message (`GlobalExceptionHandler` lacks handlers). Blocks most QA "Fail" scenarios.
2. `POST /auth/register` is public and creates STUDENT accounts, which contradicts the no-self-registration rule.
3. The admin risk configuration is saved but never used by the risk calculation.
4. No student-facing or advisor-facing API exists; those pages render empty data.
5. No OpenAPI docs and no account lockout, both required by Sprint 1 stories.

## Method and limits

Findings come from reading the repository on branch `feat/admin-pages` (commit `04e34df`): backend sources and migrations, frontend pages and services, CI workflow, and the user stories workbook. The application was not started and tests were not run, so "works" means "implemented in code", not "verified at runtime". Items marked "not verified" in the sprint files were not checked.
