import { describe, expect, it } from 'vitest';
import { mainFactorText } from './riskText';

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
