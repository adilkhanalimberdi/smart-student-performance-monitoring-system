# Roadmap - Sprints 3 to 7

Source: `docs/SSPMS_user_stories.xlsx`. State of the code is from the 2026-10-01 audit (branch `feat/admin-pages`, read not run). Detailed per-sprint plans for Sprints 3-7 should be written at the start of each sprint, in the same format as `SPRINT_2.md`.

## Schedule and load

| Sprint | Deadline | Theme | Stories | Points |
|---|---|---|---|---|
| 1 | 18-20.09.26 | Auth, roles, admin provisioning | US1-3 | 16 |
| 2 | 02.10.26 | Courses, offerings, enrollment | US4-6 | 14 |
| 3 | 16.10.26 | Assignments & manual gradebook | US7-9 | 16 |
| 4 | 30.10.26 | Attendance | US10-12 | 14 |
| 5 | 13.11.26 | Risk engine | US13-15 | 23 |
| 6 | 27.11.26 | Dashboards, alerts, AI insights | US16-18 | 21 |
| 7 | 11.12.26 | Interventions, finalization, integration, demo | US19-21 | 19 |
|  |  | **Total** |  | **123** |

Sprint 5 and 6 are the heaviest and carry the core product value (risk, alerts, AI). The teacher gradebook and attendance backend already exist in part, which is the buffer for those sprints.

## What already exists beyond the sprint it belongs to

The teacher module was built early (commits `6962b9c`, `04e34df`). `TeacherController` exposes: list offerings, offering detail, create assignment, gradebook, submit grades, mark attendance, student performance detail. `TeacherServiceImpl.recalculateEnrollmentMetrics` already recomputes current score, absence rate and risk after every grade or attendance write. The frontend teacher pages (dashboard, offering detail, gradebook, attendance marking, risk view) call these endpoints.

By contrast the **student and advisor pages are UI shells**: `StudentPages.tsx` and `AdvisorPages.tsx` render from empty local arrays and call no API, and there is no student or advisor controller in the backend. Only the schema exists for alerts, interventions, AI insights, risk snapshots and transcripts: there are no entities, repositories or services for them.

---

## Sprint 3 - Assignments & Manual Gradebook (16.10.26)

| Story | Owner | Pts | Exists | Remaining |
|---|---|---|---|---|
| US7 Teacher creates assignments | Asset Kozhan | 5 | `POST /teacher/offerings/{id}/assignments`, create modal in `TeacherPages.tsx`, types HOMEWORK/QUIZ/MIDTERM/FINAL/PROJECT/LAB in `AssignmentType` | **Enforce weights sum to 100%** per offering (no check found), validate max score > 0 and weight range, edit/delete assignment, due-date validation, restrict to the offering's own teacher |
| US8 Gradebook enter/edit | Adilkhan Kerimshe | 8 | `GET .../gradebook`, `POST .../grades` (batch), grid UI, metric recalculation on save | Verify edit of an existing score and blank (ungraded) cells, score <= max score validation, handling of weight sum < 100 in the current-score formula (it normalizes by graded weight), concurrent edit behavior, tests of the UI flow |
| US9 Student views assignments & grades | Nursat Manarbekuly | 3 | UI shell with empty arrays | **New student API** (`/student/courses`, course detail with assignments, grades, current and projected score), wire `StudentPages.tsx`, enforce "own data only" |

Risks: the projected final score in the story is "extrapolate remaining at current average"; the code stores `projectedFinalScore` equal to current score in places, so the formula must be defined and tested. Decide the neutral default for ungraded enrollments (Sprint 2 open question 3).

## Sprint 4 - Attendance (30.10.26)

| Story | Owner | Pts | Exists | Remaining |
|---|---|---|---|---|
| US10 Teacher creates class sessions | Nartay Zhaksybay | 3 | `class_sessions` table/entity, sessions listed in offering detail, UI attendance page | No standalone create-session endpoint in `TeacherController` (check whether `markAttendance` creates the session implicitly), duplicate-date guard, session list UI |
| US11 Teacher marks attendance | Adilkhan Kerimshe | 8 | `POST .../attendance`, status enum, recalculation of absence rate | Story requires PRESENT / ABSENT / **EXCUSED** / LATE; verify the enum contains EXCUSED and that EXCUSED is excluded from absence rate; edit of past marks; one-screen UX for whole roster |
| US12 Student attendance summary | Asset Kozhan | 3 | UI shell | New student attendance endpoint (per course and overall), wire `StudentAttendance` |

## Sprint 5 - Risk Engine (13.11.26)

| Story | Owner | Pts | Exists | Remaining |
|---|---|---|---|---|
| US13 Admin configures risk thresholds | Nursat Manarbekuly | 5 | `GET/PUT /admin/risk-config`, `risk_thresholds` table, `RiskSettings` page, weights-sum-100 check | The stored config is **never read**: `AcademicMetricsUtil` uses hard-coded weights (0.35 / 0.45 / 0.20) and cutoffs (30 / 65). Metric keys differ from the schema doc (`ATTENDANCE`, `CURRENT_SCORE`, `MISSED_ASSIGNMENTS` vs `ATTENDANCE_RATE`); a pseudo-row `THRESHOLDS` stores the cutoffs; missed-assignment warn/crit are hard-coded to 1 and 3 in the service. Clean this up and make the engine load it. |
| US14 Automatic risk calculation | Adilkhan Kerimshe | 13 | Recalculation hook on grade and attendance writes; enrollment-level `riskIndicator`; student-level level = worst enrollment | Read thresholds from DB (cache with Caffeine, invalidate on update); **student `currentRiskScore` is currently set to the score of whichever enrollment was recomputed last**, not an aggregate; write `risk_score_snapshots` on every recalculation (needs entity + repository); recompute all affected students when thresholds change; define missed-assignment percentage; tests for the formula with configurable weights |
| US15 Student dashboard: trend & risk | Nartay Zhaksybay | 5 | Dashboard UI with GPA chart (empty data) | Student dashboard endpoint (GPA history, current risk level, snapshot history), supportive plain-language status text, wire page |

## Sprint 6 - Dashboards, Alerts & AI Insights (27.11.26)

| Story | Owner | Pts | Exists | Remaining |
|---|---|---|---|---|
| US16 Risk-sorted dashboard | Asset Kozhan | 8 | Teacher risk view page; advisor dashboard shell; `student_profiles.advisor_id` | Advisor caseload endpoint (sorted HIGH -> LOW), teacher risk-sorted roster endpoint, wire `AdvisorPages.tsx`, pagination for large caseloads, advisor reassignment from S1-5 |
| US17 Automated risk alerts | Nursat Manarbekuly | 5 | `academic_alerts` table only | `AcademicAlert` entity/repo/service/controller; create alerts only on a level **transition** (student + advisor, optionally teacher), no duplicates while level is unchanged; list, mark read, unread count in the header |
| US18 AI-generated insight | Adilkhan Kerimshe | 8 | Spring AI + OpenRouter dependency and config; `ai_insights` table | `AiInsight` entity/service; prompt built only from computed indicators; asynchronous call on transition; strict timeout and graceful failure (page must not depend on it); store `source_risk_score`; insight panel in advisor student detail; make the AI key optional at startup so the app boots without it |

## Sprint 7 - Interventions, Finalization, Integration & Defense (11.12.26)

| Story | Owner | Pts | Exists | Remaining |
|---|---|---|---|---|
| US19 Advisor intervention log | Nartay Zhaksybay | 3 | `interventions` table; interventions page shell | Entity/service/controller (create, list by status, resolve with outcome), wire `Interventions` page, only the student's advisor may write |
| US20 Term finalization & transcript | Asset Kozhan | 8 | `transcript_records` table; transcript page shell | Finalize endpoint (final weighted score -> letter grade -> grade point), lock the offering against further edits, update `cumulative_gpa` and `total_credits`, student transcript endpoint; define the grade scale |
| US21 Integration, regression, docs, demo | Adilkhan Kerimshe | 8 | Backend unit tests; CI runs backend tests only | End-to-end suite across roles, frontend tests back in CI, seed/demo script, final README and user docs, performance and security pass, defense rehearsal |

## Cross-sprint dependencies

```
Sprint 2 (offerings, enrollments)
   -> Sprint 3 (assignments, grades) -> Sprint 5 (risk uses current score, missed assignments)
   -> Sprint 4 (sessions, attendance) -> Sprint 5 (risk uses absence rate)
Sprint 5 (risk + snapshots) -> Sprint 6 (alerts on transitions, AI on transitions, sorted dashboards)
Sprint 6 (advisor caseload, alerts) -> Sprint 7 (interventions)
Sprint 3 (final weighted score) -> Sprint 7 (finalization)
Student API (new) is needed by US9, US12, US15 and US20 -- build one shared StudentController/service early (Sprint 3).
Shared error handling (S1-1) must land before Sprint 3 so validation failures are usable.
```

## Standing technical work (do alongside, not as stories)

- Error handling and validation messages (S1-1) -- before Sprint 3.
- OpenAPI docs (S1-3) -- keep updated as endpoints are added.
- Frontend: replace the `useState` page switch with real routes (react-router is already installed) so role guards and deep links work; add frontend tests to CI.
- Remove or restrict public `/auth/register` (S1-2).
- Keep the ERD and `.agents/schema-pages-and-workflows.md` in sync with each migration (Sprint 2 adds `ects`).
- Environment: provide `.env.example`; make AI key optional for local run and tests.
