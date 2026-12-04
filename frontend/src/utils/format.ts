// Formatting rules of the redesign (UX_REDESIGN §5): same words and formats on every page.

const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const TIME_24H = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function fmtNum(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(digits);
}

/** A grade with at most one decimal and no trailing ".0": 95, 54.5. */
export function fmtGrade(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return String(Math.round(Number(value) * 10) / 10);
}

/** "62 / 100": risk scores are whole numbers, never "62.00". */
export function fmtRiskScore(score: number | null | undefined): string {
  if (score === null || score === undefined) return '—';
  return `${Math.round(Number(score))} / 100`;
}

/** "Medium risk", never "MEDIUM". */
export function riskLevelText(level: string | null | undefined): string {
  if (!level) return 'Risk not calculated';
  const lower = level.toLowerCase();
  return `${lower.charAt(0).toUpperCase()}${lower.slice(1)} risk`;
}

/** "22%", and one decimal only below 10 when it matters: "2.5%". */
export function fmtPercent(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const number = Number(value);
  const oneDecimal = Math.round(number * 10) / 10;
  const shown = Math.abs(number) < 10 && !Number.isInteger(oneDecimal) ? oneDecimal : Math.round(number);
  return `${shown}%`;
}

/** GPA always with two decimals: "3.12". */
export function fmtGpa(value: number | null | undefined): string {
  return fmtNum(value, 2);
}

/** "19 Nov", with the year only when it is not the current one. */
export function fmtShortDate(value: string | null | undefined, now: Date = new Date()): string {
  if (!value) return '—';
  const date = new Date(value);
  return date.getFullYear() === now.getFullYear() ? DAY_MONTH.format(date) : DAY_MONTH_YEAR.format(date);
}

/** "just now", "5 min ago", "2 h ago", "3 d ago" within a week; older ones as a short date. */
export function fmtRelative(value: string | null | undefined, now: Date = new Date()): string {
  if (!value) return '—';
  const elapsed = now.getTime() - new Date(value).getTime();
  if (elapsed < MINUTE_MS) return 'just now';
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} min ago`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)} h ago`;
  if (elapsed < 7 * DAY_MS) return `${Math.floor(elapsed / DAY_MS)} d ago`;
  return fmtShortDate(value, now);
}

/** "14:02". */
export function fmtTime(value: string | null | undefined): string {
  if (!value) return '—';
  return TIME_24H.format(new Date(value));
}

/** "Today", "Yesterday" or a short date: the heading of a day in a list. */
export function dayHeading(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const daysAgo = Math.round((startOfToday - startOfDay) / DAY_MS);
  if (daysAgo === 0) return 'Today';
  if (daysAgo === 1) return 'Yesterday';
  return fmtShortDate(value, now);
}

/** The full date and time, for tooltips and places with room: "19 Nov 2026, 14:02". */
export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return `${DAY_MONTH_YEAR.format(date)}, ${TIME_24H.format(date)}`;
}

/** "19 Nov 2026". */
export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—';
  return DAY_MONTH_YEAR.format(new Date(value));
}

export function termLabel(year: number, term: number): string {
  return `${year}-${year + 1} · Term ${term}`;
}
