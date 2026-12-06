# Regression checklist

Every QA scenario of `docs/SSPMS_user_stories.xlsx` (US1-US23), with the automated test that covers it or the
check to make by hand. The automated part runs in CI on every pull request to `master` and every push to it; run the manual part
before a release and before the defense, on production, once per role.

## Automated

| Where | Command | What runs |
|---|---|---|
| Backend | `cd backend && mvn test` | Unit tests and integration tests against PostgreSQL (Testcontainers; Docker must run) |
| Frontend | `cd frontend && npm run lint && npm test && npm run build` | ESLint, Vitest component and utility tests, type check and build |
| CI | GitHub Actions on every pull request to `master` and every push to it | Both of the above; a merge to `master` then builds the images and deploys |

Test names below are `Class.method` (backend) or `file: test name` (frontend, `*.test.ts(x)`).

## Student

| Story | Scenario | Covered by | By hand |
|---|---|---|---|
| US2 | Wrong password rejected | `AuthServiceTest.login_invalidCredentials_throwsException`, `GlobalExceptionHandlerTest.handleInvalidCredentialsException_returns401` | Wrong password on the login page: a message, still on the page |
| US2 | A student calling an admin endpoint gets 403 | `RoleBoundariesIntegrationTest.aStudentCallingAnAdminEndpointGets403AndNoData`, `routes: lets a role open only its own pages and the shared ones` | Open `/staff` as a student: the app goes to Home |
| US4 | Connection status and last update | `dataChip: says when data was updated, or that it is updating`, `sdu: stays quiet while the connection works or the status is unknown` | Settings → SDU connection shows Connected and Last synced |
| US4 | Disconnect revokes the token and stops updates | `SduAuthServiceTest.disconnect_revokesAndForgetsToken_evenIfRevokeFails` | Settings → Disconnect SDU, then the status says Disconnected |
| US4 | Expired access shows a Reconnect banner | `SduSyncServiceTest.unauthorized_marksConnectionExpired_andStops`, `sdu: asks for SDU sign-in when access ended, is ending or never started` | - |
| US4 | Delete all my data | `StudentDataDeletionIntegrationTest` (every table emptied, others untouched, demo refused, sync blocks it, old token refused), `DeleteMyData: deletes only after DELETE is typed, then signs out` | On the demo account: the dialog refuses with "The demo account is shared" |
| US5 | First sign-in creates the account and fills the dashboard | `SduAuthServiceTest.returningStudent_reusesAccount_andGetsQuickSync`, `SduSyncIntegrationTest.forcedFailureOfOneDataset_keepsOldRows_andNextRunRecovers` | Sign in with a real SDU account (owner) |
| US5 | Denied consent returns to login with a message | `SduAuthServiceTest.deniedConsent_returnsAccessDenied_andNeverExchanges` | - |
| US5 | Forged, replayed or expired state rejected | `SduAuthServiceTest.missingOrUnknownState_isRejectedBeforeLookingAtCode`, `.stateFromAnotherBrowser_isRejected`, `.replayedAttempt_isRejected`, `.expiredAttempt_isRejected` | - |
| US5 | SDU failing for one dataset keeps its old data | `SduSyncServiceTest.failedDataset_keepsOldData_andOthersStillSync`, `SduSyncIntegrationTest.forcedFailureOfOneDataset_keepsOldRows_andNextRunRecovers` | - |
| US7 | A term shows only its courses | `SduApiClientTest.getGrades_withPeriod_sendsYearAndTermTogether`, `courses: shows the current term riskiest first and other terms by term and name` | Courses: switch the term |
| US7 | A course without a grade shows "—" | `format: shows a dash for a missing value, never zero`, `ledger: shows a dash when SDU sent no absences` | Real SDU data: letter grades and pass/fail courses (owner, G12) |
| US7 | Freshness label | `dataChip: says when data was updated, or that it is updating` | - |
| US8 | A stale dashboard updates itself | - | Open Home when the last sync is older than the auto-sync limit (30 minutes, `AUTO_SYNC_AFTER_MS` in `StudentHome.tsx`): it refreshes in the background, no pop-up |
| US8 | The nightly job syncs every connected student | `SduSyncSchedulerTest` (one failure does not stop others, overlapping runs skipped) | Production log after 03:00: one sync per connected student |
| US8 | A 401 from SDU marks the connection expired | `SduSyncServiceTest.unauthorized_marksConnectionExpired_andStops` | - |
| US8 | Two quick refreshes do not call SDU twice | `SduSyncServiceTest.manualSync_rightAfterAnotherSync_quietlyReturnsCurrentState`, `SduSyncIntegrationTest.twoConcurrentSyncs_exactlyOneRuns_theOtherReportsSyncInProgress` | - |
| US8 | Expiry warning | `SduSyncSchedulerTest.expiryWarning_runsBeforeTheSyncLoop`, `.expiryWarning_notCreatedTwiceInTheSameWindow` | - |
| US9 | Each class in its day and time | `schedule: groups by weekday in order and sorts each day by time, leaving out classes without a time`, `schedule: reads Russian and Kazakh weekdays` | Real SDU timetable formats (owner, G12) |
| US9 | Next class | `schedule: picks the next class today that has not started`, `schedule: goes on to the next days when today is over`, `schedule: wraps to next week for a class earlier today` | - |
| US9 | No schedule shows an empty state | `schedule: is null without a usable timetable` | Schedule page of an account without a timetable |
| US10 | Transcript grouped by semester | `record: groups by semester in order, unknown last` | - |
| US10 | GPA matches the credit-weighted transcript | `record: weights the semester GPA by credits and skips pass/fail courses` | Compare with the SDU portal (owner) |
| US10 | Future courses labelled "Not passed yet" | - | Record → Study plan: courses of later semesters |
| US11 | Course page brings grades, absences and timetable | `ListQueriesIntegrationTest.theCoursePageBringsGradeAbsencesTimetableAndPlanTogether` | Open a course from Courses |
| US11 | No grade yet shows "—" | same | - |
| US12 | Warning and critical absence levels | `courses: names how close absences are to the limit`, `RiskServiceTest.absencePastWarningCutoff_alertsStudentAndAdvisorOncePerCourseAndTerm`, `.absencePastCriticalCutoff_sendsTheCriticalAlertOnly` | - |
| US12 | Margin per course | `riskText: says how much is left or how far over`, `ledger: describes absences against both limits` | - |
| US15 | Risk status and explanation | `ledger: shows the parts and the total the server sent, without summing them itself`, `riskText: names the main reason and the limit` | Home: the sentence, the equation and the scale agree |
| US15 | Current courses sorted by risk | `courses: shows the current term riskiest first and other terms by term and name` | - |
| US15 | Trend after several syncs | `ListQueriesIntegrationTest.rowsCarryTheMainFactorTrendFreshnessAndLastSuccess` | Home → Risk over time |
| US17 | Alerts, read state, unread badge, Telegram bot | `RiskServiceTest.worseningCreatesStudentAndAdvisorAlertsOnce`, `AlertServiceTest.markRead_marksTheUsersOwnUnreadAlert`, `TelegramIntegrationTest`, `TelegramServiceDisabledTest`, `Notifications: counts the unread alerts in the heading and follows an alert being opened` | Notifications: open one, badge goes down; optional Telegram link in Settings |
| US22 | A question is answered in the background | `AssistantServiceTest.aQuestionIsStoredAndAnsweredInTheBackground`, `AssistantChat: shows the answer once a poll finds it written` | Ask the assistant "What can I do this week?" |
| US22 | Nothing is sent before the notice is accepted | `AssistantServiceTest.theNoticeMustBeAcceptedFirst`, `.aChangedNoticeIsAcceptedAgain` | - |
| US22 | Another user cannot open a conversation | `AssistantServiceTest.anotherUsersConversationDoesNotExist` | - |
| US22 | Claude down: Gemini answers; a refusal is final | `FallbackAiGatewayTest.anOutageOrALimitGoesToTheSecondAndStartsTheTextAgain`, `.aRefusalIsFinal` | - |

## Advisor

| Story | Scenario | Covered by | By hand |
|---|---|---|---|
| US2 | Staff routed to their dashboard | `AuthServiceTest.login_success_returnsAuthResponse`, `RoleGuard: returns to the remembered page of the same role, else home` | Sign in as an advisor: Students opens, advisor menu only |
| US6 | An advisor opening an unassigned student gets 403 | `AdvisorServiceTest.checkAdvisee_unassignedOrUnknownStudent_isDenied`, `AdvisorStudentViewsControllerTest.anotherAdvisorsStudentIsRefusedEverywhere` | - |
| US11 | No course page of another advisor's student | `AdvisorStudentViewsControllerTest.anotherAdvisorsStudentIsRefusedEverywhere` | - |
| US16 | Students ordered by risk | `ListQueriesIntegrationTest.anAdvisorSeesOnlyTheirStudentsHighestRiskFirst` | Students: highest risk first |
| US16 | Filter High | `ListQueriesIntegrationTest.levelAndStaleFiltersRunInTheDatabase` | - |
| US16 | Search and paging | `ListQueriesIntegrationTest.searchIgnoresCaseMatchesTheSduIdAndTakesPercentLiterally`, `.pagesAreStableAndCounted` | - |
| US17 | Advisor alerted when a student's level rises | `RiskServiceTest.worseningCreatesStudentAndAdvisorAlertsOnce` | - |
| US18 | Insight stored after a level change | `InsightServiceTest.aLevelChangeStoresAnInsightThatExplainsTheStoredScore` | Student page → Explain |
| US18 | An AI failure does not break the page | `InsightServiceTest.aProviderFailureStoresNothingAndThePanelStaysEmpty`, `InsightPanel: says when the last attempt failed and keeps the button usable` | - |
| US18 | The insight names the driving part | `InsightServiceTest.anAnswerNamingTheWrongMainFactorIsRetriedOnce` | - |
| US19 | Log, resolve, another advisor refused | `InterventionServiceTest.aNoteIsSavedAsOpenWithNames`, `.resolvingRecordsTheOutcomeAndDateOnce`, `.anotherAdvisorCanNeitherReadNorWrite`, `Interventions: logs a follow-up and reloads the list` | Student page → Log a follow-up, then resolve it |
| US22 | An advisor no longer assigned cannot ask about the student | `AssistantServiceTest.anAdvisorWhoIsNoLongerAssignedCannotAskMore` | - |

## Admin

| Story | Scenario | Covered by | By hand |
|---|---|---|---|
| US1 | Unknown id returns 404 with a message | `GlobalExceptionHandlerTest.handleNotFoundException_returns404`, `AdminServiceTest.getStudentSdu_unknownStudent_throwsNotFound` | - |
| US1 | Duplicate or invalid request returns 409/400 | `AdminServiceTest.createUser_duplicateUsername_throwsIllegalState`, `GlobalExceptionHandlerTest.handleValidationException_returns400WithFieldErrors` | - |
| US1 | An unexpected error is not leaked | `GlobalExceptionHandlerTest.handleGenericException_returns500` | - |
| US1 | OpenAPI / Swagger | `OpenApiEnabledIntegrationTest`, `OpenApiDisabledIntegrationTest` | Local run with `API_DOCS_ENABLED=true`: `/api/v1/swagger-ui.html` |
| US2 | Lock after 5 wrong passwords | `LoginAttemptServiceTest.locksUsernameAfterMaxConsecutiveFailures`, `AuthServiceTest.login_lockedUsername_isRefusedWithoutCheckingThePassword` | - |
| US3 | A new advisor can sign in | `AdminServiceTest.createUser_staffAccount_success` | Staff → New account, sign in with it |
| US3 | Duplicate username rejected | `AdminServiceTest.createUser_duplicateUsername_throwsIllegalState` | - |
| US3 | Deactivated account cannot sign in | `RoleBoundariesIntegrationTest.aDeactivatedStaffAccountCannotSignInWithItsPassword`, `SduAuthServiceTest.deactivatedStudent_cannotSignIn` | Deactivate a test account, try to sign in |
| US3 | Reset password shown once | `AdminServiceTest.resetPassword_staffAccount_returnsNewPasswordOnce`, `Admin: keeps a new password open on Escape; only Done closes it` | - |
| US3 | Edit name or email | `AdminServiceTest.updateUser_changesNameAndNormalizedEmail` | - |
| US6 | A new SDU student appears in the roster | `ListQueriesIntegrationTest.adminFiltersByAdvisorConnectionAndSearch` | - |
| US6 | An unknown SDU advisor gets an account | `AdvisorProvisionerTest.unknownAdvisor_getsAnAccountFromTheName` | - |
| US6 | Assigning a non-advisor is rejected | `AdminServiceTest.assignAdvisor_nonAdvisor_isRejected` | - |
| US13 | Saved settings are used | `RiskEvaluatorTest.config_readsAdminThresholds`, `AdminServiceTest.updateRiskConfig_success_savesFourEntries` | Risk formula: change a weight, save |
| US13 | Weights not adding up to 100 rejected | `AdminServiceTest.updateRiskConfig_weightsNotSummingTo100_throws`, `Admin: blocks saving and says why while the weights do not add up to 100` | - |
| US13 | Every student rescored at once | `RiskRecalculatorTest.recalculatesEveryComputedStudent_withoutAlerts_andSkipsOneThatFails` | - |
| US14 | High absences and low grades give High | `RiskEvaluatorTest.absencesPastCriticalAndLowGrades_isHighRisk` | - |
| US14 | A missing part is left out | `RiskEvaluatorTest.missingMetrics_areLeftOutAndWeightsRenormalized` | - |
| US14 | A snapshot per recalculation | `RiskServiceTest.firstCalculationRecordsBaseline`, `.everyRecalculationRecordsWhenItRanEvenWithoutAScoreChange` | - |
| US20 | Overview counters | `AdminServiceTest.getOverviewStats_returnsSduAndRiskAggregates`, `Admin: answers how many students reach SDU and names only what needs the admin` | Overview numbers match the Students list |
| US20 | Expiring soon and failed syncs | `ListQueriesIntegrationTest.adminListsAccessEndingSoonAndFailedSyncs` | - |

## Every role

| Story | Scenario | Covered by | By hand |
|---|---|---|---|
| US21 | CI runs the backend tests and frontend lint and build | GitHub Actions | - |
| US21 | The demo script runs without errors | - | The demo of every role on production: sign in, Home, Courses, Schedule, Record, Assistant, Settings; advisor Students, student page, follow-ups; admin Overview, Students, Staff, Risk formula |
| US21 | Documentation matches the system | - | README (features, configuration, API), `docs/DEMO_STUDENT.md`, this checklist |
| US23 | No page scrolls sideways at 375 px | - | Every page at 375 px, light and dark |
| US23 | Old addresses lead to the new pages | `routes: sends a user back to the page they wanted, moved to its current address`, `routes: keeps a course name through the move` | Open `/student/courses`: lands on `/courses` |
| US23 | Every field has a label; contrast and both themes | `ui: names the level in words, not only by color`, Lighthouse 100/100/100/100 on checked pages (05.12.26) | Keyboard through the login, Settings and a dialog; landing page interactive demos on `/login` |
