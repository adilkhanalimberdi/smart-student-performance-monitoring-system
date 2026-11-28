import { describe, expect, it } from 'vitest';
import type { CourseStatus, RiskDriver } from '../types';
import { absenceLimits, absenceMargin, coursesNeedingAttention, riskSentence } from './riskText';

const driver = (overrides: Partial<RiskDriver>): RiskDriver => ({
  metric: 'ABSENCE', level: 'MEDIUM', points: 30, value: 22, course: 'Physics', courseValue: 22, warn: 15, crit: 25, ...overrides,
});
const course = (lesson: string, absencePercent: number | null, riskLevel: CourseStatus['riskLevel'] = 'LOW'): CourseStatus =>
  ({ lesson, grade: 80, letterGrade: null, credits: 5, absencePercent, riskLevel });

describe('riskSentence', () => {
  it('names the main reason and the limit', () => {
    expect(riskSentence([driver({})])).toBe('Mainly because of absences in Physics: 22% of classes missed, the limit is 25%.');
    expect(riskSentence([driver({ metric: 'CURRENT_GRADE', course: 'Calculus', courseValue: 48, warn: 70 })]))
      .toBe('Mainly because of current grades: the lowest is Calculus with 48, a warning starts below 70.');
    expect(riskSentence([driver({ metric: 'GPA', course: null, value: 1.8, warn: 2 })]))
      .toBe('Mainly because of the cumulative GPA of 1.80, a warning starts below 2.00.');
  });

  it('says all is fine when nothing pulls the risk up', () => {
    expect(riskSentence([driver({ level: 'LOW' })])).toBe('Your grades and absences are within the limits.');
    expect(riskSentence([])).toBe('Your grades and absences are within the limits.');
  });
});

describe('absences', () => {
  it('reads the limits from the score, else the defaults', () => {
    expect(absenceLimits([driver({ warn: 10, crit: 20 })])).toEqual({ warn: 10, crit: 20 });
    expect(absenceLimits([])).toEqual({ warn: 15, crit: 25 });
  });

  it('says how much is left or how far over', () => {
    expect(absenceMargin(22.5, 25)).toBe('2.5% left before the limit');
    expect(absenceMargin(28, 25)).toBe('3% over the limit');
  });

  it('lists courses that need attention, riskiest first, at most three', () => {
    const courses = [course('Art', 0), course('Physics', 22), course('Calculus', 5, 'HIGH'), course('Chemistry', 16), course('Biology', 30)];

    expect(coursesNeedingAttention(courses, 15).map(c => c.lesson)).toEqual(['Calculus', 'Biology', 'Physics']);
    expect(coursesNeedingAttention([course('Art', 0)], 15)).toEqual([]);
  });
});
