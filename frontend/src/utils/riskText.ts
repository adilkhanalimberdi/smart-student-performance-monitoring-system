import type { AdvisorStudent, CourseStatus, RiskDriver } from '../types';
import { fmtGpa, fmtNum, fmtPercent } from './format';

const FACTOR_NAMES: Record<string, string> = { ABSENCE: 'Absences', CURRENT_GRADE: 'Current grades', GPA: 'GPA' };

/** "Absences · Physics 1 · 22.5% missed", "Current grades · Calculus · grade 48.0" or "GPA 2.10". */
export function mainFactorText(factor: AdvisorStudent['mainFactor']): string {
  if (!factor) return '—';
  if (factor.metric === 'GPA') return `GPA ${fmtNum(factor.value, 2)}`;
  const value = factor.metric === 'ABSENCE' ? `${fmtNum(factor.value, 1)}% missed` : `grade ${fmtNum(factor.value, 1)}`;
  return `${FACTOR_NAMES[factor.metric]} · ${factor.course || 'unknown course'} · ${value}`;
}

// Defaults of the risk formula, used only when the score has no absence part to read the limits from
const DEFAULT_ABSENCE_WARN = 15;
const DEFAULT_ABSENCE_CRIT = 25;

/**
 * The sentence under the level in the student's status block, from the part that adds most to the score:
 * "Mainly because of absences in Physics: 22% of classes missed, the limit is 25%."
 */
export function riskSentence(drivers: RiskDriver[]): string {
  const top = drivers[0];
  if (!top || top.level === 'LOW') return 'Your grades and absences are within the limits.';
  switch (top.metric) {
    case 'ABSENCE':
      return `Mainly because of absences in ${top.course}: ${fmtPercent(top.courseValue)} of classes missed, the limit is ${fmtPercent(top.crit)}.`;
    case 'CURRENT_GRADE':
      return `Mainly because of current grades: the lowest is ${top.course} with ${fmtNum(top.courseValue)}, a warning starts below ${fmtNum(top.warn)}.`;
    default:
      return `Mainly because of the cumulative GPA of ${fmtGpa(top.value)}, a warning starts below ${fmtGpa(top.warn)}.`;
  }
}

/** The absence limits of the formula: from the score's absence part, or the defaults. */
export function absenceLimits(drivers: RiskDriver[]): { warn: number; crit: number } {
  const absence = drivers.find(driver => driver.metric === 'ABSENCE');
  return absence ? { warn: Number(absence.warn), crit: Number(absence.crit) } : { warn: DEFAULT_ABSENCE_WARN, crit: DEFAULT_ABSENCE_CRIT };
}

/** "2.5% left before the limit", or how far over it is. */
export function absenceMargin(percent: number, crit: number): string {
  const left = crit - percent;
  return left > 0 ? `${fmtPercent(left)} left before the limit` : `${fmtPercent(-left)} over the limit`;
}

/** Courses at warning or worse (absences or the course's own risk), riskiest first, at most `limit`. */
export function coursesNeedingAttention(courses: CourseStatus[], warn: number, limit = 3): CourseStatus[] {
  const rank = (course: CourseStatus) => (course.riskLevel === 'HIGH' ? 2 : course.riskLevel === 'MEDIUM' ? 1 : 0);
  return courses
    .filter(course => rank(course) > 0 || (course.absencePercent ?? 0) >= warn)
    .sort((a, b) => rank(b) - rank(a) || (b.absencePercent ?? 0) - (a.absencePercent ?? 0))
    .slice(0, limit);
}
