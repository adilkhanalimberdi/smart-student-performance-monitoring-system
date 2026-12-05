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
 * "Mainly because of absences in Physics: 22% of classes missed, the limit is 25%." The overall level can be
 * medium while every part is below its own warning, so the sentence follows the overall level, not the part's.
 * `isAboutStudent`: told to an advisor about the student instead of to the student.
 */
export function riskSentence(level: string | null, drivers: RiskDriver[], isAboutStudent = false): string {
  const top = drivers[0];
  const isOverallLow = !level || level.toUpperCase() === 'LOW';
  if (!top || (isOverallLow && top.level === 'LOW')) {
    return isAboutStudent ? 'Grades and absences are within the limits.' : 'Your grades and absences are within the limits.';
  }
  if (top.level === 'LOW') {
    return `No single part is past its warning, but together they raise the score; the largest is ${partName(top)}.`;
  }
  switch (top.metric) {
    case 'ABSENCE':
      return `Mainly because of absences in ${top.course}: ${fmtPercent(top.courseValue)} of classes missed, the limit is ${fmtPercent(top.crit)}.`;
    case 'CURRENT_GRADE':
      return `Mainly because of current grades: the lowest is ${top.course} with ${fmtNum(top.courseValue)}, a warning starts below ${fmtNum(top.warn)}.`;
    default:
      return `Mainly because of the cumulative GPA of ${fmtGpa(top.value)}, a warning starts below ${fmtGpa(top.warn)}.`;
  }
}

function partName(driver: RiskDriver): string {
  if (driver.metric === 'ABSENCE') return `absences in ${driver.course} (${fmtPercent(driver.courseValue)} missed)`;
  if (driver.metric === 'CURRENT_GRADE') return `current grades (lowest ${driver.course}, ${fmtNum(driver.courseValue)})`;
  return `the cumulative GPA (${fmtGpa(driver.value)})`;
}

/** The absence limits of the formula: from the score's absence part, or the defaults. */
export function absenceLimits(drivers: RiskDriver[]): { warn: number; crit: number } {
  const absence = drivers.find(driver => driver.metric === 'ABSENCE');
  return absence ? { warn: Number(absence.warn), crit: Number(absence.crit) } : { warn: DEFAULT_ABSENCE_WARN, crit: DEFAULT_ABSENCE_CRIT };
}

/** "2.5% left before the limit", or how far over it is. */
export function absenceMargin(percent: number, crit: number): string {
  const left = Math.round((crit - percent) * 10) / 10;
  if (left === 0) return 'At the limit';
  return left > 0 ? `${fmtPercent(left)} left before the limit` : `${fmtPercent(-left)} over the limit`;
}

/** Why a course is in Needs attention: absences when they are past the warning, otherwise the grade. */
export function attentionReason(course: CourseStatus, warn: number, crit: number): string {
  const absences = course.absencePercent;
  if (absences != null && Number(absences) >= warn) return absenceMargin(Number(absences), crit);
  if (course.grade != null) return `Low current grade: ${fmtNum(course.grade)}`;
  return absences != null ? absenceMargin(Number(absences), crit) : 'Course risk is raised';
}

/** Courses at warning or worse (absences or the course's own risk), riskiest first, at most `limit`. */
export function coursesNeedingAttention(courses: CourseStatus[], warn: number, limit = 3): CourseStatus[] {
  const rank = (course: CourseStatus) => (course.riskLevel === 'HIGH' ? 2 : course.riskLevel === 'MEDIUM' ? 1 : 0);
  return courses
    .filter(course => rank(course) > 0 || (course.absencePercent ?? 0) >= warn)
    .sort((a, b) => rank(b) - rank(a) || (b.absencePercent ?? 0) - (a.absencePercent ?? 0))
    .slice(0, limit);
}

export interface EquationPart {
  metric: RiskDriver['metric'];
  /** The points as shown: whole numbers, or one decimal when whole numbers would not add up to the shown score. */
  points: string;
  label: string;
  detail: string;
}

const PART_LABELS: Record<RiskDriver['metric'], string> = { ABSENCE: 'Absences', CURRENT_GRADE: 'Current grades', GPA: 'GPA' };

/**
 * The parts of the score as the equation shows them. The score and the parts both come from the server (D5); this only
 * picks how many decimals keep the written sum honest after rounding.
 */
export function equationParts(drivers: RiskDriver[], score: number): EquationPart[] {
  const roundedSum = drivers.reduce((sum, driver) => sum + Math.round(Number(driver.points)), 0);
  const digits = roundedSum === Math.round(Number(score)) ? 0 : 1;
  return drivers.map(driver => ({
    metric: driver.metric,
    points: fmtNum(driver.points, digits),
    label: PART_LABELS[driver.metric],
    detail: partDetail(driver),
  }));
}

function partDetail(driver: RiskDriver): string {
  if (driver.metric === 'ABSENCE') {
    return `${driver.course ? `${driver.course}, ` : ''}${fmtPercent(driver.course ? driver.courseValue : driver.value)} of classes missed`;
  }
  if (driver.metric === 'CURRENT_GRADE') return driver.course ? `${driver.course}, grade ${fmtNum(driver.courseValue)}` : `average grade ${fmtNum(driver.value)}`;
  return `cumulative ${fmtGpa(driver.value)}`;
}
