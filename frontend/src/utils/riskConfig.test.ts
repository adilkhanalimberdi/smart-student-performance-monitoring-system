import { describe, expect, it } from 'vitest';
import type { AdminRiskConfig, UpdateRiskConfigPayload } from '../types';
import { isRiskFormChanged, riskFormOf, riskFormProblem, totalWeightOf } from './riskConfig';

const VALID: UpdateRiskConfigPayload = {
  absenceWeight: 40, gradeWeight: 40, gpaWeight: 20,
  mediumThreshold: 30, highThreshold: 60,
  absenceWarn: 15, absenceCrit: 25,
  gradeWarn: 70, gradeCrit: 50,
  gpaWarn: 2.5, gpaCrit: 2,
};

describe('riskFormOf', () => {
  it('turns the numbers the server sends as strings into numbers', () => {
    const config = { ...VALID, gpaWarn: '2.50', updatedAt: null, updatedBy: 'admin' } as unknown as AdminRiskConfig;
    expect(riskFormOf(config)).toEqual(VALID);
  });
});

describe('riskFormProblem', () => {
  it('accepts a valid formula', () => {
    expect(totalWeightOf(VALID)).toBe(100);
    expect(riskFormProblem(VALID)).toBeNull();
  });

  it('accepts decimal weights that add up to 100', () => {
    const decimals = { ...VALID, absenceWeight: 0.1, gradeWeight: 64.1, gpaWeight: 35.8 };
    expect(totalWeightOf(decimals)).toBe(100);
    expect(riskFormProblem(decimals)).toBeNull();
  });

  it('names the first broken rule', () => {
    expect(riskFormProblem({ ...VALID, gpaWeight: 30 })).toBe('The weights must add up to 100%; now they add up to 110%');
    expect(riskFormProblem({ ...VALID, mediumThreshold: 60 })).toBe('Medium risk must start below high risk');
    expect(riskFormProblem({ ...VALID, highThreshold: 120 })).toBe('The high level must start at 100 or below');
    expect(riskFormProblem({ ...VALID, absenceWarn: 25 })).toBe('The absence warning must be below the critical cutoff');
    expect(riskFormProblem({ ...VALID, gradeCrit: 70 })).toBe('The grade warning must be above the critical cutoff');
    expect(riskFormProblem({ ...VALID, gpaCrit: 2.5 })).toBe('The GPA warning must be above the critical cutoff');
  });

  it('asks for a number when a field is empty or negative', () => {
    expect(riskFormProblem({ ...VALID, gradeWarn: Number.NaN })).toBe('Every field needs a number');
    expect(riskFormProblem({ ...VALID, absenceWeight: -10, gradeWeight: 90 })).toBe('Numbers cannot be negative');
  });
});

describe('isRiskFormChanged', () => {
  it('is true only when a number differs from the saved one', () => {
    expect(isRiskFormChanged({ ...VALID }, VALID)).toBe(false);
    expect(isRiskFormChanged({ ...VALID, gpaCrit: 1.9 }, VALID)).toBe(true);
  });
});
