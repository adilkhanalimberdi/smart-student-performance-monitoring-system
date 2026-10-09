# Sprint 2 - Connect SDU: Sign-in, Data Sync & Advisor Assignment

- **Deadline:** 02.10.26 (re-planned on 08.10.26, delivered 09.10.26)
- **Stories:** US4, US5, US6 (14 points)
- **Source:** `docs/SSPMS_user_stories.xlsx` (sheets "User Story 4-6", "US4-6QATest")

## Why this sprint changed

Sprint 2 was planned as the manual academic catalog: admins create courses, open offerings for teachers and
enroll students, and teachers later type grades and attendance by hand. Before that work was finished, SDU
Platform opened an OAuth API that returns each student's real academic data. Typing the same data in again
would duplicate the university's records and be wrong as soon as anything changed there, so the team
replaced the manual model:

| Before (US4-6 as first written) | Now |
|---|---|
| US4 Course catalog management (admin) | US4 SDU connection management (student) |
| US5 Course offerings & teacher assignment (admin) | US5 Sign in with SDU & academic data sync (student / developer) |
| US6 Student enrollment into offerings (admin) | US6 Student roster & advisor assignment (admin) |

Consequences: the TEACHER role, courses, offerings, enrollments, assignments, class sessions and manual
attendance were removed (migration `V4__sdu_integration.sql`). Owners and point estimates stayed the same.

## Goal

A student signs in with their SDU account and sees their own academic data in SSPMS without typing anything;
the data stays current on its own; the admin can see every student and make sure each has an advisor.

## Stories

### US4 - SDU connection management (Nursat Manarbekuly, 3 pts) - Done

As a student, I want to see whether my SDU account is connected and when my data was last updated, and to
reconnect or disconnect SDU, so that I stay in control of the access I granted.

- `GET /student/sdu` returns status, token expiry, last sync time/status/error.
- `POST /student/sdu/disconnect` revokes the token at SDU Platform (`/oauth/revoke`) and deletes it locally
  even if SDU is unreachable; synced data stays visible but stops updating.
- Dashboard shows the connection block; a banner offers **Reconnect SDU** when access expired, was revoked,
  or SDU needs a new login (409 `sdu_reconnect_required` / `sdu_2fa_required`).
- Every data view shows "Updated from SDU <time>" (`fetched_at`), never presenting old data as fresh.

### US5 - Sign in with SDU & academic data sync (Adilkhan Kerimshe, 8 pts) - Done

As a student, I want to sign in with my SDU portal account and have my grades, absences, schedule and
transcript pulled into SSPMS automatically, so that I never enter my academic data by hand.

- OAuth 2.0 Authorization Code + PKCE (S256), public client, exact redirect URI
  (`GET /auth/sdu/authorize`, `GET /auth/sdu/callback`, `POST /auth/sdu/exchange`).
- State and PKCE verifier stored server-side (hashed state), bound to the browser by an HttpOnly cookie,
  valid 10 minutes, consumed once. Denied consent, wrong/missing/replayed/expired state and failed code
  exchange all end on the login page with a clear message.
- First sign-in creates the student account and profile from SDU `/profile`; later sign-ins reuse it.
- Access token encrypted with AES-256-GCM, never sent to the browser or logged. The SPA gets a 60-second
  one-time code and exchanges it for SSPMS JWTs.
- Sync: full after sign-in (all terms, transcript, study plan), quick when the student opens a stale
  dashboard or presses refresh (current term), nightly full sync at 03:00 for every live token.
  Each dataset is replaced in its own transaction; one failing dataset keeps its old rows.
  Bounded retries for 429/502/503/504. Refreshing is silent: no pop-ups, the page updates itself.

### US6 - Student roster & advisor assignment (Nartay Zhaksybay, 3 pts) - Done

As an admin, I want to see every student who signed in with SDU, with their connection state, and assign
each one an advisor, so that every student has someone responsible for following their progress.

- Admin **Students** page: GPA, risk, advisor selector, SDU status, last sync and its result, manual sync,
  activate/deactivate.
- During sync, a student without an advisor gets the advisor SDU names for them. An existing advisor account
  with the same name (word order and case ignored) is reused; otherwise an advisor account is created from the
  name ("Sagynysh Nartaikyzy" -> username `sagynysh`, email `sagynysh.nartaikyzy@sdu.edu.kz`, Cyrillic
  transliterated) with a random password nobody knows. An admin's choice is never overridden; ambiguous names
  and deactivated accounts are skipped.
- Admins give an advisor access with **Reset password** on Staff Accounts; the generated password is shown once and the advisor changes it under Settings.
- Advisors see only their assigned students (403 otherwise).
- Overview shows students connected to SDU, needing reconnect, with failed sync and without an advisor.

## Also done in this sprint

- Risk engine reads the admin's weights and cutoffs (it ignored them before) and runs after every sync,
  with snapshots and alerts on a rising level. This was Sprint 5 work, pulled forward because it needed
  rewriting for SDU data anyway.
- Student pages: dashboard, grades & absences by term, weekly timetable, transcript & study plan,
  alerts. Advisor pages: risk-sorted student list, student detail, alerts.
- First administrator from configuration (`APP_ADMIN_*`), `.env.example`, demo seeder removed (no mock data).
- Moodle deadlines dropped (scope `moodle:read` no longer requested, table removed in `V5`): they depended on
  a separate Moodle connection in SDU Platform and were not essential for risk monitoring.

## Acceptance checklist (QA sheets "US4-6QATest")

| Story | Scenario | Expected | Verified by |
|---|---|---|---|
| US4 | 1 Status visible | Connected, expiry and last update shown | UI; `StudentDataService` |
| US4 | 2 Disconnect | Token revoked and deleted, data kept, banner offers reconnect | `SduAuthServiceTest.disconnect_*` |
| US4 | 3 Expired access | 401 from SDU marks the connection expired; banner asks to reconnect | `SduSyncServiceTest.unauthorized_*` |
| US5 | 1 First sign-in | Account created, token encrypted, data synced, dashboard filled | `SduAuthServiceTest.successfulCallback_*`; manual |
| US5 | 2 Consent denied / forged state | Back on login with a message, no account, no token exchange | `deniedConsent_*`, `missingOrUnknownState_*`, `stateFromAnotherBrowser_*`, `replayedAttempt_*`, `expiredAttempt_*` |
| US5 | 3 SDU partly unavailable | Other datasets still update, old rows kept, status PARTIAL | `SduSyncServiceTest.failedDataset_*`; `SduApiClientTest.badGateway_*` |
| US6 | 1 Roster | Every SDU student listed with connection state | `AdminServiceTest.getStudents_*` |
| US6 | 2 Assign advisor | Advisor saved; only ADVISOR accounts accepted; SDU's advisor reused or created | `assignAdvisor_*`, `AdvisorProvisionerTest`, `SduSyncServiceTest.profileSync_*` |
| US6 | 3 Advisor isolation | Advisor gets 403 for a student not assigned to them | `AdvisorServiceTest` |

`mvn test`: 102 tests, all passing. Frontend `lint` and `build` clean.

## Demo script

1. Admin signs in (staff form) -> Overview shows 0 students.
2. A student clicks **Sign in with SDU**, logs in at SDU Platform, approves access -> lands on the dashboard;
   it fills in by itself within a minute.
3. Student opens Grades & Absences, Schedule, Transcript.
4. Admin -> Students: the student is listed with SDU status Connected and the advisor SDU names for them
   (created automatically if new).
5. Admin -> Staff Accounts -> **Reset password** on that advisor -> copy the password shown once.
6. Advisor signs in with it -> sees the student in My Students sorted by risk, opens the detail.
7. Student -> Dashboard -> Disconnect SDU -> banner offers Reconnect.

## Open points

- The meaning of SDU's `grade` field (running total vs. percentage) must be checked on real data; it drives
  the "current grade" risk component.
- The production reverse proxy must forward `/api/v1/auth/sdu/*` to the backend.
