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
3. **Numbers are display type.** Scores, GPA, credits and times are set large at regular weight (400), never bold.
4. **Every scale shows its thresholds.** No bar without the marks that give it meaning.
5. **Risk is never color alone:** word plus shape (Low ● circle, Medium ◆ diamond, High ▲ triangle) plus color.
6. **Half empty must look intended.** During a term most courses have no grade; "—" with "in progress" is a normal state.
7. **One accent.** Ultramarine marks the user's position, the active place and links. Nothing else is blue.

## 3. Tokens

CSS variables in `frontend/src/style/index.css`, mapped in `@theme` to Tailwind names (`bg-bg`, `text-fg-2`, ...). Contrast measured
against `--bg`, WCAG AA (4.5:1) for all text tokens.

| Token | Light | Dark | Use | Contrast L / D |
|---|---|---|---|---|
| `--bg` | `#f6f4ef` | `#111725` | page: warm paper / night blue (lightened 05.12.26) | |
| `--fg` | `#18191e` | `#eceef3` | text, rules, primary button | 16.0 / 15.4 |
| `--fg-2` | `#50525a` | `#a5abba` | secondary text | 7.1 / 7.8 |
| `--fg-3` | `#62646c` | `#8a91a3` | labels, captions, axis ticks | 5.4 / 5.7 |
| `--line` | `#e0ddd4` | `#262f43` | row lines, track background | |
| `--rule` | `#263848` | `#dfe3ec` | 2 px section rules, the risk line (steel blue in light) | |
| `--soft` | `#ece9e1` | `#1a2234` | hover, notices | |
| `--accent` | `#2a3cf4` | `#8f9bff` | position dot, links | 6.3 / 7.1 |
| `--accent-soft` | `#e6e8f8` | `#1e2549` | AI insight block (use `--fg-2` there, not `--fg-3`) | |
| `--low` | `#14744b` | `#5fd19d` | Low | 5.3 / 9.5 |
| `--med` | `#985200` | `#f2ae4f` | Medium, warning | 5.4 / 9.3 |
| `--high` | `#bf2f1a` | `#ff7d66` | High, over the limit, errors | 5.3 / 7.1 |

**The frame.** The sidebar and the phone's top and tab bars sit on a dark panel in both themes (`.ink-panel`): steel blue
`#2f4558` in the light theme, `#0a0e17` in the dark one, with their own text colours (all at least 4.6:1 on the panel and its hover colour). The
owner chose it on 05.12.26: first graphite from five variants, then a muted blue from four, because a saturated navy did not
suit the warm paper. The favicon and the phone browser bar (`theme-color`) use the same colour. The current page is marked by a
faint white band across the sidebar's width with a 3 px `--fg` bar on its left edge (a 2 px bar across the top of a phone tab), not
by an accent square: on 05.12.26 the owner found the blue square looked like an AI badge and chose the band and bar from four variants. The Assistant's conversation list marks the open one the same way.

Text colours keep at least 4.6:1 on `--bg`, `--soft` and `--accent-soft` in both themes (Lighthouse, 04.12.26).

Radius: 4 px for buttons, inputs and the one filled block; 2 px for tags; round only for dots. No shadows except the focus ring.
The one exception is the landing under the sign-in form (D36): its demos sit in rounded app-window frames with soft
shadows, cards and accent light behind them, so they read as windows placed on the page. Nothing from it goes into the app.

## 4. Type

Self-hosted (CSP: fonts from the site only), from `@fontsource`: Golos Text variable (full Cyrillic, Kazakh included), IBM Plex
Mono 400/500, and Bricolage Grotesque variable for the landing only. All OFL. Google Fonts, Inter, IBM Plex Sans and Onest are removed.

| Role | Font | Size / line | Weight | Where |
|---|---|---|---|---|
| Headline | Golos Text | 34/1.15 (phone 28), the same on every page | 500, -0.01em | the answer sentence, a person's name |
| Total | Golos Text | 34 | 500 | the score at the end of the equation |
| Figure | Golos Text | 26 (parts), 32 (stats) | 400 | equation parts, GPA, credits, next class |
| Section | Golos Text | 24/1.2 | 600, -0.01em | section headings above a 2 px rule |
| Grade | Golos Text | 17 | 400 | grades in tables |
| Body | Golos Text | 15/1.55 | 400 | text |
| Small | Golos Text | 13-14 | 400 | sub lines, notes |
| Label | Golos Text | 13, sentence case | 500 | labels over figures, table heads (no small caps: they read as noise) |
| Code | Plex Mono | 12 | 400 | course codes, SDU id, dates in lists and chart axes |

Tables use `tabular-nums` so columns line up; elsewhere the face's proportional digits read better ("11", not "1 1"). Plex
Mono is never used for values, only for identifiers and dates. The landing under sign-in keeps Bricolage Grotesque for its
headlines (`--font-brand`, D36); the app itself uses Golos Text only (D39), and no app text is set tighter than
-0.01em: tighter spacing left uneven gaps between letters.

## 5. Space and layout

- 4 px base: 4, 8, 12, 16, 24, 32, 40, 56. Sections are 56 apart on desktop, 40 on phone.
- **Desktop (≥ 1024):** text sidebar 232 px (mark, nav with counts, the user at the bottom), content up to 1180 px with 56 px side padding.
  A top line on every page: context on the left (term and program, or the breadcrumb), the data state on the right ("Synced with SDU 2 h ago").
  That is the only place the sync time appears (05.12.26: the owner found it repeated three times per page); a page adds a line
  below only when part of a sync failed. No green dot for a fine state, only the amber one when the student must act.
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
| `RiskEquation` | one compact line (D39, revised): each part is its number (26) with a two-line note beside it (what it is, the course behind it), joined by + and =, the total (34) last; each sign travels with the part after it, so a wrapped line never ends on a bare sign; on phones two by two, the number over its note. Parts from `riskDrivers`, the total from `riskScore`; never sums anything itself (D5). If the rounded parts do not add up to the rounded score, the parts show one decimal |
| `RiskSummary` | the risk answer as one box of its own (D38): a strip in the level's colour with its icon and name (and "Based on data from" when stale), the headline, "How the score is made" with `RiskEquation` and `RiskScale`, then actions. Used on the student's Home and the advisor's student page; `level` null when the risk is not known |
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

Calm and short, to show that something arrived or changed (owner, 05.12.26). Only transforms and opacity, so nothing shifts the
layout; nothing loops except the skeleton shimmer. All of it is off under `prefers-reduced-motion`.

- **Intro:** on the first open of a tab the mark draws itself on the dark panel, the name rises, and the panel lifts away
  (about 1.7 s). A reload (F5) skips it (`sessionStorage`); a click or any key ends it.
- **Pages:** a new page rises 8 px into place (320 ms); its sections follow 60 ms apart, also when they arrive with their data.
- **Figures:** the equation and the admin counts count up from 0 (700 ms, ease-out) in a box of their final width.
- **Scales:** the risk bar and the absence tracks grow from the start, the position dot slides from 0 (700 ms); the risk line
  draws from left to right, then its points appear.
- **Small things:** tab underlines grow from the middle, the current page mark grows in, buttons press 1 px, dialogs and the
  phone menu slide in, the theme switch cross-fades.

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
