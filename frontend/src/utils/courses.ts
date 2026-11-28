import type { Absence, Grade } from '../types';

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

/**
 * The current term riskiest first (most absences), so problems are on top; past terms and "All terms" newest term
 * first, then by name.
 */
export function sortCourses(rows: CourseRow[], isCurrentTerm: boolean): CourseRow[] {
  const byName = (a: CourseRow, b: CourseRow) => a.lesson.localeCompare(b.lesson);
  if (isCurrentTerm) {
    return [...rows].sort((a, b) => (b.absence?.absencePercent ?? -1) - (a.absence?.absencePercent ?? -1) || byName(a, b));
  }
  return [...rows].sort((a, b) => b.year - a.year || b.term - a.term || byName(a, b));
}

/** The word under an absence value, by the formula's limits. */
export function absenceStatus(percent: number, warn: number, crit: number): { label: string; className: string } {
  if (percent >= crit) return { label: 'Limit reached', className: 'text-risk-high' };
  if (percent >= warn) return { label: 'Close to the limit', className: 'text-risk-medium' };
  return { label: 'Within the limit', className: 'text-fg-muted' };
}
