import type { AdvisorStudent } from '../types';
import { fmtNum } from './format';

const FACTOR_NAMES: Record<string, string> = { ABSENCE: 'Absences', CURRENT_GRADE: 'Current grades', GPA: 'GPA' };

/** "Absences · Physics 1 · 22.5% missed", "Current grades · Calculus · grade 48.0" or "GPA 2.10". */
export function mainFactorText(factor: AdvisorStudent['mainFactor']): string {
  if (!factor) return '—';
  if (factor.metric === 'GPA') return `GPA ${fmtNum(factor.value, 2)}`;
  const value = factor.metric === 'ABSENCE' ? `${fmtNum(factor.value, 1)}% missed` : `grade ${fmtNum(factor.value, 1)}`;
  return `${FACTOR_NAMES[factor.metric]} · ${factor.course || 'unknown course'} · ${value}`;
}
