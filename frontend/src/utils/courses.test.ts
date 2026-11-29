import { describe, expect, it } from 'vitest';
import type { Absence, Grade } from '../types';
import { absenceStatus, courseRiskKey, courseRiskReason, mergeCourses, sortCourses } from './courses';

const grade = (lesson: string, year = 2026, term = 1): Grade =>
  ({ year, term, lesson, grade: 80, letterGrade: null, credits: 5, ects: 6, pfGrade: null, finGrade: null });
const absence = (lesson: string, absencePercent: number, year = 2026, term = 1): Absence => ({ year, term, lesson, absencePercent });

describe('courses', () => {
  it('puts grades and absences of a course in one row, ignoring case and spaces', () => {
    const rows = mergeCourses([grade('Physics')], [absence(' physics', 20), absence('Art', 0)]);

    expect(rows).toHaveLength(2);
    expect(rows.find(r => r.lesson === 'Physics')?.absence?.absencePercent).toBe(20);
  });

  it('shows the current term riskiest first and other terms by term and name', () => {
    const rows = mergeCourses([grade('Art'), grade('Physics'), grade('Calculus', 2025, 2)], [absence('Physics', 22), absence('Art', 3)]);

    expect(sortCourses(rows, true).map(r => r.lesson)).toEqual(['Physics', 'Art', 'Calculus']);
    expect(sortCourses(rows, false).map(r => r.lesson)).toEqual(['Art', 'Physics', 'Calculus']);
  });

  it('puts a course at risk for its grade above one with more absences', () => {
    const rows = mergeCourses([grade('Calculus'), grade('Physics')], [absence('Calculus', 0), absence('Physics', 12)]);
    const risk = new Map([[courseRiskKey('Calculus'), 'HIGH' as const]]);

    expect(sortCourses(rows, true, risk).map(r => r.lesson)).toEqual(['Calculus', 'Physics']);
  });

  it('names how close absences are to the limit', () => {
    expect(absenceStatus(26, 15, 25).label).toBe('Limit reached');
    expect(absenceStatus(15, 15, 25).label).toBe('Close to the limit');
    expect(absenceStatus(3, 15, 25).label).toBe('Within the limit');
  });

  it('says which part makes a course risky', () => {
    expect(courseRiskReason({ absenceStatus: 'WARNING', riskLevel: 'MEDIUM' })).toBe('Because of absences');
    expect(courseRiskReason({ absenceStatus: 'OK', riskLevel: 'HIGH' })).toBe('Because of the current grade');
    expect(courseRiskReason({ absenceStatus: null, riskLevel: 'LOW' })).toBe('Grade and absences are fine');
  });
});
