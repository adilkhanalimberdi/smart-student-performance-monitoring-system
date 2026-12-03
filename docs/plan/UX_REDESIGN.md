# UX redesign

> 04.12.26: the visual language and the skill named here are superseded by [HANDOFF_FRONTEND.md](HANDOFF_FRONTEND.md).

Goal from the owner: lighter, easier to read and use, intuitive; today the data is "smeared across the
interface" and some things repeat. The visual language of `.agents/DESIGN.md` stays (flat, enterprise, small
radii, no gradients/emojis, light and dark themes). What changes is **information architecture, page
composition, wording and interaction**. Problems being fixed: AUDIT.md §4, B1-B4, B10, B12.

Use the built-in `frontend-design` skill when building the new pages, and check every page at phone width
(375 px) and desktop (1440 px) in both themes.

---

## 1. Principles

1. **One fact, one home.** Each piece of data has one canonical place; other places link to it, they don't
   repeat it. SDU status lives in the header chip and Settings; course numbers live on the Courses page and the
   course page.
2. **Answer "what should I do?" first.** Every home screen starts with one sentence and at most one primary
   action, then the details.
3. **Show only what needs attention; reveal the rest.** Healthy courses collapse into "3 courses are fine";
   problems are expanded.
4. **Same words, same formats everywhere** (§5).
5. **Everything clickable is a link** with a URL (D11), reachable by keyboard, with a visible focus ring.
6. **Fewer boxes.** Flat sections with dividers, as DESIGN.md asks; cards only for the one status block.

---

## 2. Navigation (information architecture)

### Header (all roles)

`SPMS` wordmark (small, plain) · role home link · **Data chip** (students: "SDU · updated 2 h ago" or
"Reconnect SDU" in amber; advisors/admins: nothing) · **Bell** with unread count and dropdown (latest 8,
"Mark all read", "All notifications") · theme toggle · user menu (Settings, Log out).

### Student (before → after)

| Before | After | Why |
|---|---|---|
| Dashboard | **Home** `/student` | renamed; rebuilt (§3.1) |
| Grades & Absences | **Courses** `/student/courses?year=&term=` | grade + absences + limit bar + risk in one table |
| Absence Limits | merged into Courses (limit column + "needs attention" on Home) | was a whole page for one column |
| (course page, no URL) | `/student/courses/:course?year=&term=` | deep link, breadcrumb back to Courses |
| Schedule | **Schedule** `/student/schedule` | keeps timetable; "next class" also on Home |
| Transcript | **Record** `/student/record` with tabs Transcript · Study plan | adds GPA per semester and plan progress |
| Alerts | bell + **Notifications** `/notifications` (inbox, paginated) | not a nav item any more |
| - | **Assistant** `/student/assistant/:conversationId?` | new |
| Settings | user menu → `/settings` | |

Final student nav: **Home · Courses · Schedule · Record · Assistant** (5 items).

### Advisor

| Before | After |
|---|---|
| My Students | **Students** `/advisor` (search, filters, paging) |
| Student Detail (nav item, empty until chosen) | removed from nav; `/advisor/students/:id/:tab` |
| Alerts | bell + `/notifications` |
| - | **Follow-ups** `/advisor/interventions` (all open interventions across students) |

Student page tabs: **Overview · Courses · Schedule · Record · Interventions · Assistant**. Course pages for
advisors: `/advisor/students/:id/courses/:course` (same component as the student's, US11 scenario 3).

### Admin

**Overview** (counters + the US20 lists: expiring within 7 days, failed syncs with the error, each with
Sync now) · **Students** (paginated, search, advisor assignment) · **Staff** (create, edit name/email,
activate, reset password) · **Risk formula**.

---

## 3. Page specs

### 3.1 Student Home

Top to bottom:

1. **Status block** (the only card). Level in words with its color dot and one sentence, generated from the
   top driver, e.g. "Medium risk, mainly because of absences in Physics: 22% of classes missed, the limit is
   25%." Under it: score as "62 / 100", GPA, credits as small secondary stats, and two actions: **What can I
   do?** (opens the assistant with a prefilled question; hidden if AI is off) and **See courses**.
   When risk is unknown: "Not enough data from SDU yet" + the reason (syncing / connection issue).
2. **Needs attention**: up to 3 courses in WARNING/CRITICAL (absences or grade), each one line with a limit
   bar and the margin ("2.5% left before the limit"). If none: one muted line "All courses are within the
   limits".
3. **Next class**: one line from the timetable ("Today 14:00 · Physics · Lecture · F-204").
4. **This term**: compact course list (course, grade, absences with mini bar, risk dot), whole row is a link.
5. **Risk over time**: the chart, only with ≥ 2 points, with level bands (Low/Medium/High background zones),
   short date ticks ("12 Nov"), score as integers.

Removed from Home: the SDU banner when nothing is needed, the "Last synced" line, the footer SDU line, the
Recent Alerts list (bell instead), the separate drivers box (merged into the status sentence and the Courses
page). The full "What affects the risk" breakdown moves behind a "How is this calculated?" disclosure on the
status block.

### 3.2 Courses

Term selector (latest first, "All terms"). One table: Course · Grade (current, letter/final when issued) ·
Absences (value + limit bar + status word) · Credits · Risk. Sorted riskiest first in the current term,
alphabetically in past terms. Mobile: each row becomes a two-line item. A one-line legend under the table:
"Absences: share of classes missed. Warning from 15%, critical at 25%."

### 3.3 Course page

Breadcrumb `Courses / Physics`. Header: course name, term, credits/ECTS, risk dot. Three facts in one row:
**Grade** (with "In progress, final not issued yet" when there is no final, fixes B1), **Absences** (bar +
margin), **Course risk** (and which of the two drives it). Then Timetable slots, Study plan info
(type, requisites, semester), and an "Ask the assistant about this course" link.

### 3.4 Record

Tabs Transcript · Study plan. Transcript: semesters as sections with **semester GPA** and credits in the
section header, cumulative GPA at the top (US10 task). Study plan: progress "96 of 240 ECTS", then remaining
courses grouped by semester, passed ones collapsed.

### 3.5 Notifications

Inbox list, paginated, filter All / Unread, grouped by day. Each item: severity stripe, title, one-line
message, time, and a link to the place it is about (course, student; from the alert's structured `link`,
WP-5.1). Opening marks it read. "Mark all read".

### 3.6 Advisor Students

Toolbar: search (name or SDU id), level filter (All/High/Medium/Low), "Data out of date" filter, sort (risk,
name, last sync). Table: Student (name, program) · Risk (dot + level + score + trend arrow) · Main factor
("Absences · Physics 22%") · GPA · Follow-ups (open count) · Data (fresh / stale icon with tooltip).
Paginated (D14). Row → student page. These columns come from the roster API in one request per page
(WP-2.4), not from per-student calls.

### 3.7 Advisor student page

Header: name, program, risk, data freshness, actions **Log follow-up** and **Ask assistant**. Freshness keeps
everything `SduStatusResponse` already tells (connection state, per-dataset failures, last success, whether the
risk is up to date) instead of a single flag: a stale note when the connection is not active (US16 scenario 3)
**or** a dataset failed, naming what is out of date. Overview tab: AI insight panel (AI_ASSISTANT.md
§2.5) · How the risk is made (drivers) · Needs attention courses · Open follow-ups · Recent alerts about this
student · Risk over time.

### 3.8 Admin Overview

Counters row (connected, need reconnect, failed, at risk by level) then two short tables: "Access ends within
7 days" and "Last sync failed" (student, error in words, when, Sync now). Each links to the student row.

### 3.9 Settings

Profile (read-only for students: data from SDU), SDU connection (status, expiry, last sync, Sync now,
Disconnect), Notifications (browser notifications toggle, D9), Appearance, Password (staff), AI (clear my
conversations).

---

## 4. Components to build or rework (`frontend/src/components`)

- `AppHeader` with `DataChip`, `NotificationBell`, `UserMenu`; `Sidebar` from a role nav config; the router
  layout replaces the `page` switch in `App.tsx`.
- `StatusBlock`, `AttentionList`, `LimitBar` (shared by Home, Courses, course page), `RiskDot`,
  `TrendChart` (level bands), `Breadcrumbs`, `Pagination`, `SearchInput`, `FilterChips`, `Disclosure`.
- `LinkRow` table row pattern: first cell holds the `<Link>`, row click delegates to it (B4).
- `InsightPanel`, `InterventionList`/`InterventionForm`, `ChatThread`, `ChatComposer`, `ConversationList`.
- Skeletons shaped like each of these (global rule: skeletons, not spinners). The existing
  `components/skeleton.tsx` is the base.
- Split `StudentPages.tsx` and `AdminPages.tsx` into one file per page under `pages/student/`,
  `pages/advisor/`, `pages/admin/` as they are rewritten.

## 5. Wording and formatting

| Thing | Rule | Example |
|---|---|---|
| Risk score | integer out of 100 | `62 / 100` (never `62.00`) |
| Risk level | sentence case word + colored dot | "Medium risk" (never `MEDIUM`) |
| Percent | no decimals unless < 10 and fractional | `22%`, `2.5%` |
| GPA | 2 decimals | `3.12` |
| Missing | em dash in tables, a sentence in prose | `—`, "No grade yet" |
| Dates | relative for < 7 days, else `19 Nov`; time 24h; full date in tooltip | "2 h ago", "19 Nov 14:02" |
| Numbers | `tabular-nums`, same font as text | no monospace |
| Absences | "absences" / "classes missed", never "attendance" | |
| Alerts (backend text) | same rules; rewrite the messages in `RiskServiceImpl` | "Your risk rose to high (score 100, was medium)." |

Formatting helpers live in `frontend/src/utils/format.ts`; add unit tests for them (Vitest, D16).

## 6. Acceptance for the redesign

- Every page has a URL; refresh keeps the page; browser Back works; role guards redirect.
- No fact appears twice on the same screen (manual check per page against §3).
- Keyboard only: every page navigable, focus visible, rows reachable (B4).
- 375 px: no horizontal page scroll, tables collapse to item lists.
- Both themes checked with screenshots; contrast of risk colors meets WCAG AA on text.
- Loading (skeleton), empty and error states on every data view.
- Lighthouse accessibility ≥ 90 on Home, Courses, Students (use the chrome-devtools MCP or the browser panel).
