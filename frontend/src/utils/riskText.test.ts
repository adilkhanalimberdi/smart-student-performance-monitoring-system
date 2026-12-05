import { describe, expect, it } from 'vitest';
import type { CourseStatus, RiskDriver } from '../types';
import { absenceLimits, absenceMargin, attentionReason, coursesNeedingAttention, equationParts, mainFactorText, riskSentence } from './riskText';

const driver = (overrides: Partial<RiskDriver>): RiskDriver => ({
  metric: 'ABSENCE', level: 'MEDIUM', points: 30, value: 22, course: 'Physics', courseValue: 22, warn: 15, crit: 25, ...overrides,
});
const course = (lesson: string, absencePercent: number | null, riskLevel: CourseStatus['riskLevel'] = 'LOW'): CourseStatus =>
  ({ lesson, grade: 80, letterGrade: null, credits: 5, absencePercent, riskLevel });

describe('riskSentence', () => {
  it('names the main reason and the limit', () => {
    expect(riskSentence('HIGH', [driver({})])).toBe('Mainly because of absences in Physics: 22% of classes missed, the limit is 25%.');
    expect(riskSentence('HIGH', [driver({ metric: 'CURRENT_GRADE', course: 'Calculus', courseValue: 48, warn: 70 })]))
      .toBe('Mainly because of current grades: the lowest is Calculus with 48, a warning starts below 70.');
    expect(riskSentence('HIGH', [driver({ metric: 'GPA', course: null, value: 1.8, warn: 2 })]))
      .toBe('Mainly because of the cumulative GPA of 1.80, a warning starts below 2.00.');
  });

  it('says all is fine when nothing pulls the risk up', () => {
    expect(riskSentence('LOW', [driver({ level: 'LOW' })])).toBe('Your grades and absences are within the limits.');
    expect(riskSentence('LOW', [])).toBe('Your grades and absences are within the limits.');
  });

  it("speaks about the student, not to them, on the advisor's page", () => {
    expect(riskSentence('LOW', [], true)).toBe('Grades and absences are within the limits.');
  });

  it('does not call a medium risk fine when no part is past its warning', () => {
    expect(riskSentence('MEDIUM', [driver({ level: 'LOW', courseValue: 14 })]))
      .toBe('No single part is past its warning, but together they raise the score; the largest is absences in Physics (14% missed).');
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
    expect(absenceMargin(25, 25)).toBe('At the limit');
    expect(absenceMargin(24.96, 25)).toBe('At the limit');
  });

  it('says why a course needs attention', () => {
    expect(attentionReason(course('Physics', 22), 15, 25)).toBe('3% left before the limit');
    expect(attentionReason({ ...course('Calculus', 5, 'HIGH'), grade: 45 }, 15, 25)).toBe('Low current grade: 45');
  });

  it('lists courses that need attention, riskiest first, at most three', () => {
    const courses = [course('Art', 0), course('Physics', 22), course('Calculus', 5, 'HIGH'), course('Chemistry', 16), course('Biology', 30)];

    expect(coursesNeedingAttention(courses, 15).map(c => c.lesson)).toEqual(['Calculus', 'Biology', 'Physics']);
    expect(coursesNeedingAttention([course('Art', 0)], 15)).toEqual([]);
  });
});

describe('mainFactorText', () => {
  it('names the part, its course and its value', () => {
    expect(mainFactorText({ metric: 'ABSENCE', points: 24, course: 'Physics 1', value: 22.5 })).toBe('Absences · Physics 1 · 22.5% missed');
    expect(mainFactorText({ metric: 'CURRENT_GRADE', points: 30, course: 'Calculus', value: 48 })).toBe('Current grades · Calculus · grade 48.0');
    expect(mainFactorText({ metric: 'GPA', points: 8, course: null, value: 2.1 })).toBe('GPA 2.10');
  });

  it('shows a dash when no part has data', () => {
    expect(mainFactorText(null)).toBe('—');
  });
});

describe('equationParts', () => {
  const part = (metric: RiskDriver['metric'], points: number, extra: Partial<RiskDriver> = {}): RiskDriver =>
    ({ metric, level: 'LOW', points, value: 0, course: null, courseValue: null, warn: 0, crit: 0, ...extra });

  it('shows whole points when they add up to the shown score', () => {
    const parts = equationParts([
      part('ABSENCE', 33.6, { course: 'Networks', courseValue: 22 }),
      part('CURRENT_GRADE', 21.3, { course: 'Probability', courseValue: 54 }),
      part('GPA', 7.4, { value: 3.12 }),
    ], 62.3);

    expect(parts.map(p => p.points)).toEqual(['34', '21', '7']);
    expect(parts.map(p => p.detail)).toEqual(['Networks, 22% of classes missed', 'Probability, grade 54', 'cumulative 3.12']);
  });

  it('shows one decimal when whole points would not add up', () => {
    const parts = equationParts([part('ABSENCE', 10.4), part('CURRENT_GRADE', 10.4), part('GPA', 10.4)], 31.2);

    expect(parts.map(p => p.points)).toEqual(['10.4', '10.4', '10.4']);
  });
});
