# Roadmap to the defense

Order, dependencies and dates for [PLAN.md](PLAN.md). The sprint deadlines come from
`docs/SSPMS_user_stories.xlsx`: **Sprint 6: 27.11.26** (US16-18), **Sprint 7: 11.12.26** (US19-21).

## Order and dependencies

```
Phase 1  WP-1.1 login protection + headers ─┐
         WP-1.2 correctness fixes           ├─ independent, small; do first
         WP-1.4 vitest setup ───────────────┤
         WP-1.3 routing ────────────────────┘── every frontend WP after this builds on routes

Phase 2  WP-2.1 AI foundation ──> US18 insight ──────────────┐  (Sprint 6 deadline)
         WP-2.4 paging + search (US16) ──────────────────────┤  (Sprint 6 deadline)
         WP-2.2 US19 interventions ──┐                       │
         WP-2.3 advisor parity (US11)┤                       │
         WP-2.5 US10 / US20 / US3 ───┘                       │
                                                             v
Phase 3  WP-3.1 shell ──> WP-3.2 student ──> WP-3.3 advisor ──> WP-3.4 admin/settings
                                                             │
Phase 4  WP-4.1 assistant backend (needs WP-2.1) ──> WP-4.2 assistant UI (needs WP-3.1)
                                                             │
Phase 5  WP-5.1 notification stream ──> WP-5.2 notifications UI (needs WP-3.1 bell) ──> WP-5.3 web push (stretch)
                                                             │
Phase 6  WP-6.1 leftovers ─ WP-6.2 regression ─ WP-6.3 docs ─ WP-6.4 E2E with owner ──> defense
```

WP-4.1 and WP-5.1 are backend-only and can be built while Phase 3 is in review.

## Dates

| Window | Target | Must be merged by the end of the window |
|---|---|---|
| 19-21.11 | Phase 1 | WP-1.1, WP-1.2, WP-1.3, WP-1.4 |
| 21-26.11 | Sprint 6 scope | WP-2.1 (US18), WP-2.4 (US16 search/paging); sprint docs updated for US16-18 |
| 27.11 | **Sprint 6 deadline** | US16, US17, US18 Done in `sprints/ROADMAP.md` and the xlsx |
| 27.11-01.12 | Rest of Phase 2 | WP-2.2 (US19), WP-2.3, WP-2.5 |
| 01-05.12 | Phase 3 + 4 | redesign, assistant |
| 05-07.12 | Phase 5 | notifications (web push only if time is left) |
| 07-10.12 | Phase 6 | regression, docs, xlsx, E2E with the owner, rehearsal |
| 11.12 | **Sprint 7 deadline / defense** | everything merged; nothing new after 09.12 except fixes |

If time runs short, cut in this order (last first): WP-5.3 web push → WP-6.1 delete-my-data → WP-3.4 admin
polish → advisor Assistant tab (keep the student chat) → notification browser toggle (keep toasts and the live
bell). Never cut: US18, US19, US16 paging, US21 docs, security fixes.

## Story → work package

| Story | WP | Phase |
|---|---|---|
| US1 OpenAPI (deferred) | D17 (owner) | 6 |
| US2 lockout (deferred) | WP-1.1 | 1 |
| US3 edit staff (deferred) | WP-2.5 | 2 |
| US4 delete my data (deferred) | WP-6.1 | 6 |
| US7/US8/US9/US14 real-data checks | WP-6.4 | 6 |
| US10 GPA per semester | WP-2.5 | 2 |
| US11 advisor course page | WP-2.3 | 2 |
| US16 search and paging | WP-2.4 | 2 |
| US17 paging of alerts | WP-2.4 | 2 |
| US18 AI insight | WP-2.1 | 2 |
| US19 interventions | WP-2.2 | 2 |
| US20 7-day and failed lists | WP-2.5 | 2 |
| US21 integration, docs, demo | WP-6.2-6.4 | 6 |
| Owner request: assistant chat | WP-4.1, WP-4.2 | 4 |
| Owner request: redesign | WP-3.1-3.4 | 3 |
| Owner request: push-like alerts | WP-5.1-5.3 | 5 |
