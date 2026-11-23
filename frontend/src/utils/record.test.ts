import { describe, expect, it } from 'vitest';
import type { CurriculumCourse, TranscriptRecord } from '../types';
import { bySemester, creditsOf, gpaOf, planProgress } from './record';

const record = (semester: number | null, credits: number | null, gradePoint: number | null): TranscriptRecord => ({
  semester, courseCode: `C${Math.random()}`, courseName: null, credits, ects: null, grade: null, gradePercent: null,
  letterGrade: null, gradePoint, traditionalGrade: null,
});
const course = (ects: number | null, passed: boolean | null): CurriculumCourse => ({
  semester: 1, courseCode: 'X', courseName: null, credits: null, ects, passed, courseType: null, electiveGroup: null,
  requisites: null, status: null,
});

describe('record', () => {
  it('weights the semester GPA by credits and skips pass/fail courses', () => {
    expect(gpaOf([record(1, 3, 4), record(1, 1, 2), record(1, 2, null)])).toBeCloseTo(3.5);
    expect(gpaOf([record(1, 2, null)])).toBeNull();
    expect(creditsOf([record(1, 3, 4), record(1, null, 2), record(1, 2, 0), record(1, 5, null)])).toBe(3);
  });

  it('groups by semester in order, unknown last', () => {
    const groups = bySemester([record(2, 1, 1), record(null, 1, 1), record(1, 1, 1), record(2, 1, 1)]);

    expect(groups.map(g => g.semester)).toEqual([1, 2, null]);
    expect(groups[1].items).toHaveLength(2);
  });

  it('counts passed ECTS against the whole plan', () => {
    expect(planProgress([course(6, true), course(5, false), course(null, true), course(4, null)])).toEqual({ passed: 6, total: 15 });
  });
});
