# Sprint 1 - Authentication, Roles & Admin User Provisioning

- **Deadline:** 18-20.09.26 (passed)
- **Stories:** US1, US2, US3 (16 points)
- **Source:** `docs/SSPMS_user_stories.xlsx` (sheets "User Story 1-3", "US1-3QATest")
- **Audit date:** 2026-10-01, based on reading the code on branch `feat/admin-pages` (commit `04e34df`). Nothing was run; statuses below are from code reading only.

Status legend: **Done** = implemented and matches the story; **Partial** = implemented but a story requirement or QA scenario is missing; **Missing** = not found in the code.

## Summary

The foundation of Sprint 1 is in place: schema, JWT login, role guards, admin user creation and activation toggle, CI. Three stated requirements are not met (OpenAPI docs, account lockout, user edit / advisor reassignment) and one behavior contradicts the product rules (public self-registration). Error handling for business-rule violations is also wrong: duplicates return HTTP 500 instead of a 4xx with a message (see "Cross-cutting findings").

| Story | Owner | Points | Status |
|---|---|---|---|
| US1 Core database schema & API skeleton | Adilkhan Kerimshe | 8 | Partial |
| US2 Login & role-based access | Nartay Zhaksybay | 3 | Partial |
| US3 Admin creates and manages user accounts | Asset Kozhan | 5 | Partial |

---

## US1 - Core database schema & API skeleton (Partial)

### Done
- **Schema via Flyway** (`backend/src/main/resources/db/migration/`):
  - `V1__create_user.sql` - `users` (unique username, role CHECK constraint).
  - `V2__create_refresh_token.sql` - `refresh_tokens`.
  - `V3__create_academic_schema.sql` - all remaining tables from the ERD: `courses`, `course_offerings`, `student_profiles`, `enrollments`, `assignments`, `assignment_grades`, `class_sessions`, `attendance_records`, `risk_thresholds`, `risk_score_snapshots`, `academic_alerts`, `interventions`, `ai_insights`, `transcript_records`. Foreign keys, unique constraints (`enrollments(student_id, offering_id)`, `assignment_grades`, `attendance_records`) and indexes are defined. All timestamps are `WITH TIME ZONE`.
- **Layered REST API**: controller / service (+impl) / repository / DTO (Java records) / MapStruct mapper under `com.pm.course.backend`.
- **Versioned base path**: `server.servlet.context-path: /api/v1`.
- **Uniform response wrapper**: `ApiResponse` (`success`, `data`, `error`) and `ErrorResponse`.
- **Seed data**: `bootstrap/DatabaseDataSeeder.java` (profile `!prod`) creates demo admin, teacher, advisor, 5 students, 3 courses, 2 offerings, enrollments, assignments, grades, sessions and attendance. It is idempotent.
- **ERD**: `docs/ERD.png`, linked from `README.md`.
- **CI/CD**: `.github/workflows/ci-cd.yaml` runs `mvn test` (JDK 21) on push/PR to `master`, then builds and pushes backend and frontend images to Docker Hub on `master` pushes. `docker-compose.yaml`, `.dev.yaml`, `.prod.yaml` exist.
- **Tests**: unit/web tests for auth, JWT, refresh tokens, user service, admin service, teacher service, security CORS, exception handler, and `AcademicMetricsUtil`.

### Missing / gaps against the story
| Requirement (from story) | Finding |
|---|---|
| Versioned, **documented endpoints (OpenAPI/Swagger)** | No `springdoc`/OpenAPI dependency in `backend/pom.xml`. Not implemented. |
| Invalid foreign key returns **400** (QA scenario 1) | Missing IDs go through `ResourceNotFoundException` and return 404, not 400. Other rule violations return 500 (see below). |
| "API layer must not expose raw database errors" | Generic handler returns a fixed "Internal Server Error", so raw errors are not leaked. But `DataIntegrityViolationException` is not handled, so constraint violations also become 500. |
| `GET /students/{id}` response under 300 ms (QA scenario 2) | No `/students/{id}` endpoint exists. Only `GET /users/{id}` and `/users/me`. |
| Schema documentation updated when tables are added | Only the ERD image and `.agents/schema-pages-and-workflows.md` exist. |
| Email uniqueness | `V1` has a unique constraint on `username` only; `email` has a plain index, so uniqueness is enforced in code, not in the DB. |

---

## US2 - Login & role-based access (Partial)

### Done
- `POST /auth/login` authenticates with Spring Security `DaoAuthenticationProvider` + BCrypt and returns an access token and a refresh token (`AuthServiceImpl`, `JwtService`).
- JWT carries the role; `JwtFilter` validates it on each request; sessions are stateless.
- Refresh tokens are stored in `refresh_tokens` and rotated: `POST /auth/refresh` (`RefreshTokenServiceImpl`).
- Role guards: `@EnableMethodSecurity`; `AdminController` is `hasRole('ADMIN')`, `TeacherController` is `hasAnyRole('TEACHER','ADMIN')`. Custom 401/403 handlers return JSON.
- Deactivated users cannot log in (`CustomUserDetails.isEnabled()` is `user.isActive()`).
- Frontend: `Login.tsx`, `AuthProvider` (session restore), axios interceptor with refresh-token queue, route per role (`App.tsx` `defaultPages`), role-specific sidebar in `Shell.tsx`.

### Missing / gaps
| Requirement | Finding |
|---|---|
| **Lock account for 15 minutes after 3 wrong passwords** (test script) | No attempt counter or lock anywhere. Not implemented. |
| "Incorrect username/password" message (QA scenario 2) | Bad credentials map to 401 via `BadCredentialsException`. The exact message text was not verified in the UI. |
| **No self-registration** (product rule, US3) | `SecurityConfig` permits all of `/auth/**`, so `POST /auth/register` is public and creates an active STUDENT account, and returns tokens. This contradicts "admin is the only way an account is created". Needs a decision: remove the endpoint, or restrict it. |
| "A student must never view another student's data" | No student-facing endpoints exist yet, so it is untestable today. `GET /users/{id}` is open to any authenticated user (not verified whether it checks ownership). |
| Frontend routing | Navigation is a `useState` page switch in `App.tsx`, not URL routes, although `react-router-dom` is a dependency. Direct URLs such as `/admin` do not exist, so QA scenario 3 ("open the Admin URL directly") applies only at the API level. |

---

## US3 - Admin creates and manages user accounts (Partial)

### Done
- `POST /admin/users` creates STUDENT / TEACHER / ADVISOR / ADMIN users with username, email, full name, role, password (BCrypt). Checks duplicate username and email.
- For STUDENT, a `student_profiles` row is created with defaults (faculty "General Studies", program "Undergraduate", year 1, GPA 0, risk LOW) and an optional `advisorId` at creation.
- `GET /admin/users?role=` lists users.
- `PATCH /admin/users/{id}/toggle-status` deactivates / reactivates (no deletion; history is kept).
- `GET /admin/overview` returns counts used by the admin dashboard.
- Frontend (`AdminPages.tsx`): user list with role filter, create-user form with role-specific fields, activate/deactivate action, overview dashboard. Wired to `adminService`.

### Missing / gaps
| Requirement | Finding |
|---|---|
| **Edit** accounts | No update endpoint and no edit UI. Only create and toggle exist. |
| **Assign / reassign advisor** (QA scenario 3) | Advisor can only be set at student creation. No endpoint to change it later; the caseload scenario cannot pass. No advisor listing endpoint was found either. |
| Duplicate username rejected with "This username is already taken" (QA scenario 2) | The check exists but throws `IllegalStateException`, which has no handler, so the client gets HTTP 500 "Internal Server Error", not the message. Wording also differs ("Username already taken: ..."). |
| Unknown `advisorId` | Silently ignored (`orElse(null)`), the student is created with no advisor. Advisor role is not validated. |
| Initial-password rules | Not checked beyond the DTO annotations (not reviewed in detail). |
| Deactivated user's existing tokens | Not verified whether an already-issued access token keeps working until expiry. |

---

## Cross-cutting findings (affect Sprint 1 and every later sprint)

1. **`GlobalExceptionHandler` has no handler for `IllegalStateException`, `IllegalArgumentException`, or `DataIntegrityViolationException`.** All business-rule failures (duplicate username, duplicate course code, duplicate enrollment, non-teacher assigned, weights not 100%) become HTTP 500 with no message. This is the single most valuable fix: it makes most QA "Fail" scenarios in Sprints 1-3 testable. Recommended mapping: 409 for duplicates, 400 for invalid input.
2. **Public `/auth/register`** (see US2).
3. **App cannot start without environment variables**: `application.yaml` requires `AI_MODEL_API_KEY`, `AI_MODEL_ID`, `JWT_SECRET`, `JWT_EXPIRATION_*`. Spring AI is on the classpath but not used by any service yet. Document an `.env.example`.
4. **Demo credentials are hard-coded** in `DatabaseDataSeeder` (non-prod profile only). Fine for development; make sure `prod` profile is always set in deployment.
5. **Frontend CI gap**: frontend tests were removed from the workflow (`a846ae9`); only backend tests run.

## Sprint 1 follow-up backlog (carry into Sprint 2 or a hardening pass)

| # | Item | Story | Effort |
|---|---|---|---|
| S1-1 | Add handlers for `IllegalStateException` (409), `IllegalArgumentException` (400), `DataIntegrityViolationException` (409) | US1/US3 | S |
| S1-2 | Decide on and remove/lock `POST /auth/register` | US2/US3 | S |
| S1-3 | Add springdoc OpenAPI + Swagger UI, document existing endpoints | US1 | S |
| S1-4 | Login attempt tracking + 15-minute lock after 3 failures | US2 | M |
| S1-5 | `PUT /admin/users/{id}` (edit name/email) and `PATCH .../advisor` (reassign), plus UI | US3 | M |
| S1-6 | Validate advisor role and existence when assigning | US3 | S |
| S1-7 | Unique constraint on `users.email` (new migration) | US1 | S |
| S1-8 | `.env.example` and startup notes in README | US1 | S |
