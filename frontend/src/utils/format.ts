export function fmtNum(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(digits);
}

export function fmtDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function fmtDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export function termLabel(year: number, term: number): string {
  return `${year}-${year + 1} · Term ${term}`;
}
