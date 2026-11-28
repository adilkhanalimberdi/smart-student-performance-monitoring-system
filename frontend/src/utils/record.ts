import type { CurriculumCourse, TranscriptRecord } from '../types';

export interface Semester<T> {
  /** null for records SDU sent without a semester. */
  semester: number | null;
  items: T[];
}

/** Records grouped by semester, in order; records without a semester come last. */
export function bySemester<T extends { semester: number | null }>(items: T[]): Semester<T>[] {
  const groups = new Map<number | null, T[]>();
  items.forEach(item => groups.set(item.semester, [...(groups.get(item.semester) || []), item]));
  return [...groups.entries()]
    .sort(([a], [b]) => (a ?? Number.MAX_SAFE_INTEGER) - (b ?? Number.MAX_SAFE_INTEGER))
    .map(([semester, group]) => ({ semester, items: group }));
}

/**
 * Credit-weighted GPA of the given records (US10), from the grade points SDU sends; null when no record has both
 * points and credits (pass/fail courses have no points).
 */
export function gpaOf(records: TranscriptRecord[]): number | null {
  let points = 0;
  let credits = 0;
  for (const record of records) {
    if (record.gradePoint == null || !record.credits) continue;
    points += Number(record.gradePoint) * Number(record.credits);
    credits += Number(record.credits);
  }
  return credits > 0 ? points / credits : null;
}

/** Earned credits, counted like the backend's total: only courses passed with grade points (not failed, not pass/fail). */
export function creditsOf(records: TranscriptRecord[]): number {
  return records.reduce((sum, record) => sum + (Number(record.gradePoint) > 0 ? Number(record.credits) || 0 : 0), 0);
}

/** "96 of 240 ECTS": passed ECTS against the whole plan. */
export function planProgress(courses: CurriculumCourse[]): { passed: number; total: number } {
  let passed = 0;
  let total = 0;
  for (const course of courses) {
    const ects = Number(course.ects) || 0;
    total += ects;
    if (course.passed) passed += ects;
  }
  return { passed, total };
}
