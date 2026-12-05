import type { RiskPoint } from '../types';
import { fmtShortDate } from './format';

/** The index of the point closest to `pointerX` along the chart. */
export function nearestIndex(pointerX: number, width: number, count: number): number {
  if (count <= 1) return 0;
  const step = (width - 12) / (count - 1);
  return Math.min(count - 1, Math.max(0, Math.round((pointerX - 6) / step)));
}

/** "+12 since 3 Dec", "−4 since 3 Dec" or "no change since 3 Dec" against the point before. */
export function changeText(points: RiskPoint[], index: number): string | null {
  if (index === 0) return null;
  const delta = Math.round(points[index].score) - Math.round(points[index - 1].score);
  const since = fmtShortDate(points[index - 1].computedAt);
  return delta === 0 ? `no change since ${since}` : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} since ${since}`;
}
