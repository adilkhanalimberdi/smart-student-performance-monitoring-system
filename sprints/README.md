# Sprints

Planning and status documents for the Smart Student Performance Monitoring System. Story definitions and
QA scenarios live in `docs/SSPMS_user_stories.xlsx`; these files record what the code does against them.

| File | Contents |
|---|---|
| [SPRINT_1.md](SPRINT_1.md) | Sprint 1: authentication, roles, staff accounts (closed) |
| [SPRINT_2.md](SPRINT_2.md) | Sprint 2: Connect SDU, data sync, advisor assignment, and why the plan changed |
| [ROADMAP.md](ROADMAP.md) | Sprints 3-7: stories, status, remaining work, dependencies |
| [defence-final.md](defence-final.md) | Final defence (11.12.26): story, demo script, expected questions |
| [defence.md](defence.md) | Sprint 2 defence: story, demo script, QA-to-test mapping, expected questions |

## The October 2026 change of direction

Until Sprint 2 the system was designed around data typed in by hand: admins built a course catalog and
enrolled students, teachers kept a gradebook and marked attendance. On 08.10.26 the team switched to
**SDU Platform**, an OAuth 2.0 API that returns each student's real grades, absences, schedule, transcript
and study plan. Students now sign in with their SDU account and their data is synced.

What that changed:

- Roles: STUDENT, ADVISOR, ADMIN. The TEACHER role is gone; teachers are not users of SSPMS.
- Students are never created by hand; their account appears on the first SDU sign-in.
- Course catalog, offerings, enrollment, gradebook and attendance marking were removed from the backlog
  and from the code (migration V4). Their sprint slots now hold SDU-based stories with the same owners.
- Risk uses SDU data: worst course absence %, current-term grade, transcript GPA.
- No demo or mock data: what the UI shows comes from SDU, labelled with when it was fetched.

## Status at a glance (03.12.26)

| Sprint | Deadline | Theme | Status |
|---|---|---|---|
| 1 | 18-20.09.26 | Authentication, roles & staff accounts | Done (OpenAPI added 05.12.26) |
| 2 | 02.10.26 | Connect SDU: sign-in, sync, advisor assignment | Done (delivered 09.10.26 after re-planning; "delete my data" added 05.12.26) |
| 3 | 16.10.26 | Student academic views & background sync | Done; sync hardened (retries, per-dataset state) |
| 4 | 30.10.26 | Transcript, course detail & absence limits | Done (absence-limit alerts added 30.10.26) |
| 5 | 13.11.26 | Risk engine | Done: rescoring on settings change, "what affects the risk" panel, grade semantics checked on real data |
| 6 | 27.11.26 | Advisor dashboard, alerts & AI insights | Done: search and paging, alerts with read state, AI insight |
| 7 | 11.12.26 | Interventions, sync monitoring, integration & defense | US19, US20, US22 (AI assistant) and US23 (redesign) done; US21 (real-account run, rehearsal) in progress |
