# SPMS design system: Ledger

Chosen by the owner on 04.12.26 from three rendered directions (D32). It replaces the look of `.agents/DESIGN.md` and the
visual parts of `UX_REDESIGN.md`; the page contents, wording rules (§5 there) and the rules of
[HANDOFF_FRONTEND.md](HANDOFF_FRONTEND.md) §4 still hold. The project skill `.claude/skills/spms-ui/SKILL.md` is the short form of
this file for agents.

## 1. Idea

SPMS explains a risk score. Ledger makes the explanation the design: the score is written as the sum of its parts
(`34 + 21 + 7 = 62`), every page answers its question in one large sentence first, and the rest reads like a well set report:
rules instead of boxes, large figures, quiet text. It combines the two qualities the owner asked for: **airy and premium**
(space, large type, few elements) and **a precise tool** (exact numbers, thresholds drawn on every scale, dense tables where data is dense).

What makes it ours, not a template:

1. **The equation.** The score and its parts from the backend, set as a sum. Nobody else has this, because nobody else explains the score.
2. **The scale.** A thin 0-100 line with the Medium and High thresholds marked and the student's position as a dot.
3. **Limit tracks.** Absences on a short track with the warning (thin mark) and the limit (thick mark) drawn on it.
4. **The headline answer.** "Aruzhan, your risk is 62. Mostly absences in Computer Networks: 22% missed, the limit is 25%."
5. **The mark.** A square with a baseline and a dot above it: a position on a scale.

## 2. Principles

1. **Answer first.** One sentence, then the numbers that prove it, then the details.
2. **Rules, not cards.** Sections are separated by a 2 px rule under the heading and 1 px lines between rows. A filled block is used
   only for one thing per page that is different in kind (the AI insight, a notice).
3. **Numbers are display type.** Scores, GPA, credits, times and grades are set in Bricolage Grotesque with tabular figures.
4. **Every scale shows its thresholds.** No bar without the marks that give it meaning.
5. **Risk is never color alone:** word plus shape (Low ● circle, Medium ◆ diamond, High ▲ triangle) plus color.
6. **Half empty must look intended.** During a term most courses have no grade; "—" with "in progress" is a normal state.
7. **One accent.** Ultramarine marks the user's position, the active place and links. Nothing else is blue.

## 3. Tokens

CSS variables in `frontend/src/style/index.css`, mapped in `@theme` to Tailwind names (`bg-bg`, `text-fg-2`, ...). Contrast measured
against `--bg`, WCAG AA (4.5:1) for all text tokens.

| Token | Light | Dark | Use | Contrast L / D |
|---|---|---|---|---|
| `--bg` | `#fbfbf9` | `#0e0e10` | page | |
| `--fg` | `#0f0f10` | `#f2f2ee` | text, rules, primary button | 19 / 17 |
| `--fg-2` | `#55565c` | `#a7a8ad` | secondary text | 7.1 / 8.1 |
| `--fg-3` | `#67686e` | `#8a8b91` | labels, captions, axis ticks | 5.4 / 5.7 |
| `--line` | `#e3e3df` | `#26262b` | row lines, track background | |
| `--rule` | `#0f0f10` | `#f2f2ee` | 2 px section rules | |
| `--soft` | `#f1f1ed` | `#18181c` | hover, skeleton | |
| `--accent` | `#2a3cf4` | `#8f9bff` | position dot, active, links | 6.6 / 7.6 |
| `--accent-soft` | `#e8eaff` | `#1c1f44` | AI insight block (use `--fg-2` there, not `--fg-3`) | |
| `--low` | `#15784d` | `#5fd19d` | Low | 5.3 / 10.2 |
| `--med` | `#9f5600` | `#f2ae4f` | Medium, warning | 5.3 / 10.1 |
| `--high` | `#c4321c` | `#ff7d66` | High, over the limit, errors | 5.3 / 7.7 |

Text colours keep at least 4.6:1 on `--bg`, `--soft` and `--accent-soft` in both themes (Lighthouse, 04.12.26).

Radius: 4 px for buttons, inputs and the one filled block; 2 px for tags; round only for dots. No shadows except the focus ring.

## 4. Type

Self-hosted (CSP: fonts from the site only), from `@fontsource`: Bricolage Grotesque variable, IBM Plex Sans 400/500/600,
IBM Plex Mono 400/500. All OFL. Google Fonts and Inter are removed.

| Role | Font | Size / line | Weight | Where |
|---|---|---|---|---|
| Headline | Bricolage | 44/1.05 (phone 30) | 600, -0.03em | the answer sentence, a person's name |
| Total | Bricolage | 120/0.9 (phone 80) | 500, -0.04em | the score in the equation |
| Figure | Bricolage | 64 (parts), 40 (stats) | 500 | equation parts, GPA, credits, next class |
| Section | Bricolage | 24/1.2 | 600, -0.02em | section headings above a 2 px rule |
| Grade | Bricolage | 22 | 500 | grades in tables |
| Body | Plex Sans | 15/1.55 | 400 | text |
| Small | Plex Sans | 13-14 | 400 | sub lines, notes |
| Kicker | Plex Sans | 12-13, caps, 0.08em | 500 | labels over figures, table heads |
| Code | Plex Mono | 12 | 400 | course codes, SDU id, dates in lists and chart axes |

All numbers use `font-variant-numeric: tabular-nums`. Plex Mono is never used for values, only for identifiers and dates.

## 5. Space and layout

- 4 px base: 4, 8, 12, 16, 24, 32, 40, 56. Sections are 56 apart on desktop, 40 on phone.
- **Desktop (≥ 1024):** text sidebar 232 px (mark, nav with counts, the user at the bottom), content up to 1180 px with 56 px side padding.
  A top line on every page: context on the left (term and program, or the breadcrumb), the data state on the right ("Synced with SDU 2 h ago").
- **Tablet (768-1023):** sidebar collapses to the mark and icons.
- **Phone (< 768):** top bar with the mark, page title and the data dot; a bottom tab bar with the role's main items (student: Home,
  Courses, Schedule, Record, Assistant; advisor: Students, Follow-ups, Notifications); Settings and Notifications in the top bar menu.
  Tables become lists of two-line items; the equation wraps as total first, parts in a row below.
- Detail pages (a student, a course) keep a two-column split on desktop (1.5 : 1, main on the left) and stack on phone.

## 6. Components

Built in `frontend/src/components/`, one file per group, each with a skeleton of the same shape.

| Component | Does |
|---|---|
| `AppFrame` | sidebar or bottom bar from the role's nav config, the top line, skip link, `<main>` |
| `PageHead` | kicker, headline or name, actions on the right |
| `Section` | heading, optional link, 2 px rule, children |
| `RiskEquation` | parts from `riskDrivers` (points, metric, course) and the total from `riskScore`; never sums anything itself (D5). If the rounded parts do not add up to the rounded score, the parts show one decimal |
| `RiskScale` | 0-100 line, threshold marks from the formula, labels, the position dot |
| `RiskLevel` | shape + word + color; `size="sm"` in tables |
| `LimitTrack` | value, track 0-30%, warning and limit marks; "—" with a sentence when unknown |
| `Figure` | kicker, big value, sub line |
| `LedgerTable` | table with ruled rows; the first cell holds the link, the row click delegates (B4); becomes `LedgerList` under 768 |
| `Entry` | date column + body: follow-ups, alerts, notifications |
| `Tabs` | text tabs on the rule, accent underline, counts in mono |
| `Button` | primary: solid `--fg`; secondary: 1.5 px outline; ghost; danger: `--high` outline. Height 40 (32 small) |
| `Notice` | one ruled line or a filled block for "syncing", "reconnect SDU", "data out of date"; never more than one per page |
| `InsightBlock` | the AI insight on `--accent-soft`, with "Written by AI..." |
| `TrendChart` | thin line, square points, threshold lines with labels, only with ≥ 2 points, the last point in accent |
| `EmptyState`, `ErrorState` | a sentence and one action, aligned left, no illustrations |

## 7. States

- **Loading:** skeletons shaped like the content (the equation as three short and one tall block, rows as lines), shimmer off under
  `prefers-reduced-motion`. No spinners.
- **Empty:** one sentence saying why and what happens next ("SDU has not returned a schedule for this term yet").
- **Error:** what failed in words, and Try again.
- **SDU:** syncing (top line says "Syncing with SDU", data stays), reconnect (Notice with the action), out of date ("Based on data from ...", D24).
- **Unknown risk:** the headline becomes "Not enough data from SDU yet" with the reason; no equation, no scale.

## 8. Motion

Only to explain a change: the position dot moves to its place on load (300 ms, ease-out), rows fade in (150 ms). Nothing loops except the skeleton shimmer. All of it off under `prefers-reduced-motion`.

## 9. URLs (D33)

The role is in the token, not in the path. Old paths redirect with `replace`, keeping the query.

| Old | New |
|---|---|
| `/student`, `/advisor`, `/admin` | `/` (the role's home) |
| `/student/courses[/:course]` | `/courses[/:course]` |
| `/student/schedule`, `/student/record`, `/student/assistant[/:id]` | `/schedule`, `/record`, `/assistant[/:id]` |
| `/student/absence-limits` | `/courses` |
| `/advisor/students/:id[/:tab]`, `.../courses/:course` | `/students/:id[/:tab]`, `/students/:id/courses/:course` |
| `/advisor/interventions` | `/follow-ups` |
| `/admin/students`, `/admin/staff`, `/admin/risk-formula` | `/students`, `/staff`, `/risk-formula` |
| `/notifications`, `/settings`, `/login` | unchanged |

`/students` is the advisor's caseload for an advisor and the management list for an admin. A path the role cannot open goes to its home.

## 10. Check list for every page

- [ ] Answer sentence first; no fact twice on the screen.
- [ ] Risk with word + shape; thresholds on every scale; numbers tabular.
- [ ] Skeleton, empty, error and the SDU states.
- [ ] 1440 and 375 px, light and dark, no sideways scroll; screenshots.
- [ ] Keyboard: every action reachable, visible focus ring (2 px accent, 2 px offset).
- [ ] Wording of UX_REDESIGN §5: absences = classes missed, "—" for unknown, `62 / 100`, `3.12`, `22%`.
- [ ] No mock data, no emojis, English.
