---
name: spms-ui
description: Use before building, changing or reviewing any SPMS frontend page or component (frontend/src/components, frontend/src/pages, frontend/src/style). Gives the Ledger design system, the rules that must not break and the check list. Not for backend or AI code.
---

# SPMS UI: Ledger

The full system is `docs/plan/DESIGN_SYSTEM.md`; the product rules are `docs/plan/HANDOFF_FRONTEND.md` §4 and the wording is
`docs/plan/UX_REDESIGN.md` §5. Read the parts you need before you write code. This file is the short form.

## Look

- Answer first: each page opens with one large sentence (Golos Text 500, 34, phone 28) that answers its question. The risk
  answer is the one exception to rules-not-cards: it sits in `RiskSummary`, a box tinted by the level (D38).
- Rules, not cards: section heading in Golos Text 600 24 above a 2 px `--rule` line; rows separated by 1 px `--line`. A filled block
  only for the AI insight or one notice.
- Numbers are large at regular weight (400), never bold; `tabular-nums` only in tables. Text is Golos Text 15, never
  tighter than -0.01em. IBM Plex Mono only for
  codes, ids and dates. Labels in sentence case, no small caps. Bricolage Grotesque is for the landing only.
- One accent (`--accent`, ultramarine) for the user's position and links. Nothing else is blue. The current page or item is
  marked by a thin `--fg` bar at its edge (in the sidebar on a faint band), never by an accent dot or square.
- Fonts are self-hosted through `@fontsource`; never link a font, image or script from another host (CSP).
- Radius 4 px, tags 2 px; no shadows; focus ring 2 px accent with 2 px offset. Only the landing under sign-in (`pages/Landing.tsx`,
  `pages/landing/`, D36) has rounded frames, shadows and glows; keep them out of the app.

## Signature parts

- `RiskEquation`: parts from `riskDrivers` + total from `riskScore`. Never compute or sum the score in the frontend (D5).
- `RiskScale`: 0-100 line with the formula's thresholds and a position dot.
- `LimitTrack`: absences with the warning (thin) and limit (thick) marks.
- `RiskLevel`: word + shape (Low circle, Medium diamond, High triangle) + color. Never color alone.

## Must not break

1. Absences are the share of classes **missed**; SDU gives a percentage only. Unknown is "—" in tables, a sentence in prose, never 0.
2. Every data view has a skeleton of the same shape, an empty state, an error state and the SDU states (syncing, reconnect, out of date).
3. URLs from `src/routes.ts` only; old paths keep redirecting; filters live in the query string; browser Back works.
4. Assistant: the notice is accepted before the first question; answers render only through `SafeText`; `aiPrivacy.ts` text is consent.
5. 375 px without sideways scroll, keyboard reachable, `prefers-reduced-motion` respected, WCAG AA in both themes.
6. No mock data, no emojis, English UI.
7. Keep `service/`, `types/`, `utils/`, `context/`; build pages on top of them.

## Check before you call a page done

- Screenshots at 1440 and 375 px, light and dark, shown to the owner.
- No fact twice on one screen; every scale shows its thresholds.
- `npm run lint`, `npm run build`, `npm test` in `frontend` are green.
