# Sprint 2 - Academic Structure: Courses, Offerings & Enrollment

- **Deadline:** 02.10.26 (tomorrow relative to the audit date, 2026-10-01)
- **Stories:** US4, US5, US6 (14 points)
- **Source:** `docs/SSPMS_user_stories.xlsx` (sheets "User Story 4-6", "US4-6QATest")
- **Audit basis:** code on branch `feat/admin-pages` (commit `04e34df`, "add create user, course, offerings, view dashboard"). Read, not run.

## Goal

An admin can build the academic catalog by hand: create/edit courses, open a course offering (course + teacher + term), and enroll students into it. The offering must then show up on the teacher's "My Offerings" list and the student must show up in the teacher's roster and gradebook.

## Where we are

Most of Sprint 2 was built together with the Sprint 1 admin work (commit `04e34df`). The happy paths exist end to end, backend and frontend. What is missing is the validation, edit and filtering behavior that the story acceptance criteria and QA scenarios ask for. The largest blocker is the shared one from Sprint 1: business-rule errors return HTTP 500 with no message, so the "reject duplicate" scenarios cannot pass as written.

| Story | Owner | Points | Status |
|---|---|---|---|
| US4 Course catalog management | Nursat Manarbekuly | 3 | Partial |
| US5 Course offerings & teacher assignment | Adilkhan Kerimshe | 8 | Partial |
| US6 Student enrollment into offerings | Nartay Zhaksybay | 3 | Partial |

---

## US4 - Course catalog management

### Already in the code
- `GET /admin/courses` (sorted by code), `POST /admin/courses`, `DELETE /admin/courses/{id}` (`AdminController`, `AdminServiceImpl`).
- Code is trimmed and upper-cased; uniqueness checked in service and by DB constraint `uc_courses_code`.
- Credits validated `>= 1` (`AdminCreateCourseRequest`).
- Delete is blocked if the course has offerings.
- Frontend `CourseCatalog` in `AdminPages.tsx`: list, create, delete.

### Gaps
| Story / QA requirement | Gap |
|---|---|
| Fields **code, title, credits, ECTS** | There is **no ECTS field** in the entity, DTOs, table (`courses`) or UI. |
| **Edit** a course | No update endpoint, no edit UI. |
| Code immutable after creation (QA 3) | Trivially true today (no edit), but must be enforced once edit exists: ignore/reject `code` in the update request. |
| Duplicate code shows "This course code already exists" (QA 2) | Throws `IllegalStateException` -> HTTP 500 (see cross-cutting item). Message text differs from the QA wording. |
| ECTS positive integer | n/a until the field exists. |

---

## US5 - Course offerings & teacher assignment

### Already in the code
- `POST /admin/offerings` (course, teacher, `termName`, `section`), `GET /admin/offerings` (newest first, with enrollment count).
- Unique check on (course, section, term).
- `GET /teacher/offerings` returns the logged-in teacher's offerings (`TeacherController`, used by the teacher dashboard).
- A teacher may hold multiple offerings in the same term (no restriction exists).
- Frontend `CourseOfferings` in `AdminPages.tsx`: list, create form with course and teacher dropdowns (teachers loaded with `getUsers('TEACHER')`).

### Gaps
| Story / QA requirement | Gap |
|---|---|
| Only TEACHER accounts can be assigned; message "Only Teacher accounts can be assigned" (QA 2) | The service **also accepts ADMIN** (`teacher.getRole() != TEACHER && != ADMIN`) and throws `IllegalArgumentException` -> 500, wrong message. Decide whether admins may teach; the story says TEACHER only. |
| Offering cannot be created for a **deactivated** teacher | Not checked. |
| List offerings **filterable by term, course or teacher** | `GET /admin/offerings` takes no parameters. |
| Teacher dashboard **scoped to a term** (QA 3) | `GET /teacher/offerings` returns all terms; no term parameter or term selector found. |
| Section field | Not in the story (added by the team). Keep it; document it in the story/ERD. |
| Term as free text | `term_name` is a free-form string, so "Fall 2026" vs "fall 2026" create different terms. Consider a normalized value or a term picker. |
| Overview card uses a hard-coded fallback term "Fall 2025" | `AdminServiceImpl.getOverviewStats` -> cosmetic, but wrong when there are no offerings. |

---

## US6 - Student enrollment into offerings

### Already in the code
- `POST /admin/offerings/{offeringId}/enroll` with `studentId`.
- Checks: offering exists, user exists, role is STUDENT, no duplicate (also enforced by `uc_enrollments`).
- New enrollment defaults: `currentScore = 100`, `projectedFinalScore = 100`, `absenceRate = 0`, `riskIndicator = LOW`.
- Enrolled students are visible to the teacher: `GET /teacher/offerings/{id}` (roster) and `/gradebook`.
- Frontend: enroll action in the offerings page (`adminService.enrollStudent`).

### Gaps
| Story / QA requirement | Gap |
|---|---|
| "Student is already enrolled in this offering" message (QA 2) | Throws `IllegalStateException` -> 500, message lost. |
| Inactive students | Not rejected. A deactivated student can be enrolled. |
| Defaults "neutral" (QA 3) | `currentScore` 100 means a student with no grades looks perfect. Acceptable as "neutral" if the team agrees; note that Sprint 3/5 must treat "no graded work yet" explicitly (the util already returns 100 when nothing is graded). |
| Unenroll / transfer | Not in the story; deferred. |
| Bulk enrollment | Not in the story ("Self-enrollment" and bulk listed as deferred). Earlier planning notes suggesting a bulk UI are **not** part of Sprint 2. |
| Enroll UI filtering | The student picker should list only active students not already enrolled (UX; not verified in the page). |

---

## Work plan to close Sprint 2

Ordered by dependency and value. Nothing here has been started; no code was changed in this audit. Effort: S = under 2 h, M = half a day.

| # | Task | Story | Files (expected) | Effort |
|---|---|---|---|---|
| 1 | Add exception handlers: `IllegalStateException` -> 409, `IllegalArgumentException` -> 400, `DataIntegrityViolationException` -> 409; return the message. Add tests. | all | `exception/GlobalExceptionHandler.java`, `GlobalExceptionHandlerTest` | S |
| 2 | Align error messages with the QA wording (course code, offering teacher role, already enrolled). | all | `AdminServiceImpl.java`, `AdminServiceTest` | S |
| 3 | Add **ECTS** to courses: new migration `V4__add_course_ects.sql` (`ects INTEGER NOT NULL DEFAULT 5` or backfill, `CHECK > 0`), update `Course`, `AdminCreateCourseRequest`, `AdminCourseResponse`, `AdminMapper`, seeder, frontend types/form/table. | US4 | backend + `types/admin.ts`, `AdminPages.tsx` | M |
| 4 | **Edit course**: `PUT /admin/courses/{id}` accepting name, description, credits, ECTS; reject code change; add edit UI. | US4 | `AdminController`, `AdminService(+Impl)`, new `AdminUpdateCourseRequest`, `AdminPages.tsx`, `adminService.ts` | M |
| 5 | Offering validation: teacher must have role TEACHER (decide on ADMIN) and be active. | US5 | `AdminServiceImpl.createOffering` | S |
| 6 | Offering filters: optional `term`, `courseId`, `teacherId` query params on `GET /admin/offerings`; filter controls in UI. | US5 | `AdminController`, `CourseOfferingRepository`, `AdminPages.tsx` | M |
| 7 | Teacher dashboard term scope: optional `term` param on `GET /teacher/offerings`, term selector on the teacher dashboard. | US5 | `TeacherController`, `TeacherServiceImpl`, `TeacherPages.tsx` | M |
| 8 | Enrollment: reject inactive students; filter the student picker to active, not-yet-enrolled students. | US6 | `AdminServiceImpl.enrollStudent`, `AdminPages.tsx` | S |
| 9 | Fix overview fallback term (return null/"-" when no offerings). | US5 | `AdminServiceImpl.getOverviewStats` | S |
| 10 | Tests for every QA scenario below (service + controller level). | all | `AdminServiceTest` plus a new `AdminControllerTest` | M |
| 11 | Update docs: ERD (ECTS, section), README, move this sprint to "Done" in `sprints/README.md`. | all | `docs/`, `README.md` | S |

**If time is short before 02.10.26:** do 1, 2, 5, 8 first (all small, all unblock QA "Fail" scenarios), then 3 and 4 (the only missing story fields), then 6-7 as carry-over to Sprint 3.

### Sprint 1 items to fold in
S1-1 (error handlers) is task 1 above. S1-2 (`/auth/register`), S1-3 (OpenAPI), S1-5 (edit user / reassign advisor) are independent of Sprint 2 stories and can run in parallel if capacity allows.

## Acceptance checklist (from the QA sheets)

| Story | Scenario | Expected result | Status now |
|---|---|---|---|
| US4 | 1 Course created | Course saved and appears in the offering dropdown | Works (without ECTS) |
| US4 | 2 Duplicate code | "This course code already exists", no second row | Row is blocked, message lost (500) |
| US4 | 3 Code immutable | Code field locked on edit, offerings stay linked | Edit does not exist |
| US5 | 1 Offering visible to teacher | Appears on teacher's My Offerings | Works |
| US5 | 2 Non-teacher rejected | "Only Teacher accounts can be assigned" | Student rejected, message lost (500); ADMIN allowed |
| US5 | 3 Scoped to term | Dashboard for Fall 2026 shows only Fall 2026 | Not implemented |
| US6 | 1 Enroll | Student visible in roster and gradebook | Works |
| US6 | 2 Duplicate rejected | "Student is already enrolled in this offering" | Row is blocked, message lost (500) |
| US6 | 3 Defaults | risk LOW, score/absence neutral | Works (score 100, absence 0) |

## Definition of done for the sprint
- All nine scenarios above pass in an automated test and by hand in the UI.
- ECTS appears in migration, API, UI and seed data; ERD updated.
- No business-rule failure returns HTTP 500.
- `mvn test` green in CI.
- Demo script: create course -> edit it -> open offering for a teacher -> enroll a student -> log in as the teacher and see the offering, roster and gradebook.

## Open questions for the team
1. May an ADMIN account be assigned as an offering's teacher? (Code says yes, story says no. Recommendation: TEACHER only.)
2. Is `section` part of the model? (Recommendation: yes, document it.)
3. Should "neutral" enrollment defaults be `currentScore = 100` or null until first grade? (Affects Sprint 3 display and Sprint 5 risk.)
4. Keep `term_name` as free text or introduce a terms list? (Recommendation: free text with a trimmed/normalized value for now.)
