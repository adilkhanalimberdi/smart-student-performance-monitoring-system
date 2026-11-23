import type { Absence, ApiRiskLevel, CourseDetail, Grade } from '../types';

export interface CourseRow {
  year: number;
  term: number;
  lesson: string;
  grade?: Grade;
  absence?: Absence;
}

/** One row per course and term, grades and absences side by side. */
export function mergeCourses(grades: Grade[], absences: Absence[]): CourseRow[] {
  const rows = new Map<string, CourseRow>();
  const key = (year: number, term: number, lesson: string) => `${year}|${term}|${lesson.trim().toLowerCase()}`;
  grades.forEach(g => rows.set(key(g.year, g.term, g.lesson), { year: g.year, term: g.term, lesson: g.lesson, grade: g }));
  absences.forEach(a => {
    const k = key(a.year, a.term, a.lesson);
    const row = rows.get(k);
    if (row) row.absence = a;
    else rows.set(k, { year: a.year, term: a.term, lesson: a.lesson, absence: a });
  });
  return [...rows.values()];
}

const RISK_RANK: Record<string, number> = { HIGH: 2, MEDIUM: 1, LOW: 0 };

/** The risk of a course this term, from the server (grades and absences together); keyed by lower-case name. */
export function courseRiskKey(lesson: string): string {
  return lesson.trim().toLowerCase();
}

/**
 * The current term riskiest first (course risk, then absences), so problems are on top; past terms and "All terms"
 * newest term first, then by name.
 */
export function sortCourses(rows: CourseRow[], isCurrentTerm: boolean, riskByCourse: Map<string, ApiRiskLevel> = new Map()): CourseRow[] {
  const byName = (a: CourseRow, b: CourseRow) => a.lesson.localeCompare(b.lesson);
  const rank = (row: CourseRow) => RISK_RANK[riskByCourse.get(courseRiskKey(row.lesson)) ?? 'LOW'] ?? 0;
  if (isCurrentTerm) {
    return [...rows].sort((a, b) => rank(b) - rank(a)
      || (b.absence?.absencePercent ?? -1) - (a.absence?.absencePercent ?? -1)
      || byName(a, b));
  }
  return [...rows].sort((a, b) => b.year - a.year || b.term - a.term || byName(a, b));
}

/** The word under an absence value, by the formula's limits. */
export function absenceStatus(percent: number, warn: number, crit: number): { label: string; className: string } {
  if (percent >= crit) return { label: 'Limit reached', className: 'text-risk-high' };
  if (percent >= warn) return { label: 'Close to the limit', className: 'text-risk-medium' };
  return { label: 'Within the limit', className: 'text-fg-muted' };
}

/** Which of the two parts makes the course risky, in words. */
export function courseRiskReason(course: Pick<CourseDetail, 'absenceStatus' | 'riskLevel'>): string {
  if (course.absenceStatus === 'CRITICAL' || course.absenceStatus === 'WARNING') return 'Because of absences';
  if (course.riskLevel && course.riskLevel !== 'LOW') return 'Because of the current grade';
  return 'Grade and absences are fine';
}
