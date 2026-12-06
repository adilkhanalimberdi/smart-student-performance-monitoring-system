# Sprint 1 - Authentication, Roles & Staff Accounts

- **Deadline:** 18-20.09.26 (closed)
- **Stories:** US1, US2, US3 (16 points)
- **Source:** `docs/SSPMS_user_stories.xlsx` (sheets "User Story 1-3", "US1-3QATest")
- **Status updated:** 06.12.26 (all Sprint 1 stories and originally deferred items completed; see [README.md](README.md))

## Summary

Sprint 1 delivered the schema, JWT authentication, role guards, admin-managed accounts and CI. When the
project moved to SDU Platform in Sprint 2, the stories were narrowed: there is no teacher role any more,
students are no longer created by hand (they appear on their first SDU sign-in), and admins manage staff
accounts (advisors and administrators) only.

| Story | Owner | Points | Status |
|---|---|---|---|
| US1 Core database schema & API skeleton | Adilkhan Kerimshe | 8 | Done |
| US2 Login & role-based access | Nartay Zhaksybay | 3 | Done |
| US3 Admin manages staff accounts | Asset Kozhan | 5 | Done |

## What exists

- **Schema** via Flyway V1-V5 (current diagram: [docs/ERD.md](../docs/ERD.md)).
- **Layered REST API** under `/api/v1`: controller / service (+impl) / repository / DTO records / mappers,
  uniform `ApiResponse` and `ErrorResponse`.
- **Error handling:** `GlobalExceptionHandler` maps validation to 400, `IllegalArgumentException` to 400,
  `IllegalStateException` to 409, authentication to 401, access denied to 403, SDU connection problems to
  their own status with a `code`, unexpected errors to 500 without internals.
- **Authentication:** staff sign in with username/password (BCrypt); students sign in with SDU (Sprint 2).
  Both end in the same JWT access token + rotated refresh token. `/auth/register` was removed: no
  self-registration.
- **Roles:** STUDENT, ADVISOR, ADMIN. `@PreAuthorize` guards on `/student/**`, `/advisor/**`, `/admin/**`;
  advisors can open only their assigned students; `GET /users/{id}` is admin-only.
- **Accounts:** admins create advisor/admin accounts, deactivate/reactivate any account, reset staff passwords
  (the new password is shown once), and assign advisors
  to students. Deactivated users cannot sign in by either method.
- **First administrator:** created on startup from `APP_ADMIN_*` variables while no admin exists (no seed
  data, no hard-coded passwords).
- **CI/CD:** GitHub Actions runs `mvn test`, builds images, pushes to GHCR and deploys on `master`.

## Originally deferred items (completed in later sprints)

| Item | Story | Current status |
|---|---|---|
| Lock an account after repeated wrong passwords | US2 | **Done** (Sprint 6 — username lockout after 5 consecutive failed sign-ins, keeping other staff open) |
| Edit a staff account's name/email | US3 | **Done** (Sprint 7 — admin edits staff display name and email in place) |
| OpenAPI / Swagger UI | US1 | **Done** (Sprint 7 — springdoc OpenAPI & Swagger UI gated behind `API_DOCS_ENABLED=true` for local runs) |
| Unique constraint on `users.email` | US1 | **By design** — enforced in the service where relevant; SDU students may have no email. |
