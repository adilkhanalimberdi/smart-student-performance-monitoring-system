# Sprint 1 - Authentication, Roles & Staff Accounts

- **Deadline:** 18-20.09.26 (closed)
- **Stories:** US1, US2, US3 (16 points)
- **Source:** `docs/SSPMS_user_stories.xlsx` (sheets "User Story 1-3", "US1-3QATest")
- **Status updated:** 09.10.26, after the switch to SDU Platform data (see [README.md](README.md))

## Summary

Sprint 1 delivered the schema, JWT authentication, role guards, admin-managed accounts and CI. When the
project moved to SDU Platform in Sprint 2, the stories were narrowed: there is no teacher role any more,
students are no longer created by hand (they appear on their first SDU sign-in), and admins manage staff
accounts (advisors and administrators) only.

| Story | Owner | Points | Status |
|---|---|---|---|
| US1 Core database schema & API skeleton | Adilkhan Kerimshe | 8 | Done |
| US2 Login & role-based access | Nartay Zhaksybay | 3 | Done (lockout deferred) |
| US3 Admin manages staff accounts | Asset Kozhan | 5 | Done (edit deferred) |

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

## Deferred items

| Item | Story | Why deferred |
|---|---|---|
| Lock an account for 15 minutes after 3 wrong passwords | US2 | Applies only to the few staff accounts now; students authenticate at SDU, which handles lockout and 2FA. |
| Edit a staff account's name/email | US3 | Low value with a handful of staff; deactivate + recreate covers it. |
| OpenAPI / Swagger UI | US1 | Would add a new dependency; endpoints are listed in the README and sprint docs. |
| Unique constraint on `users.email` | US1 | Enforced in the service; SDU students may have no email. |
