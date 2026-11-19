import { describe, expect, it } from 'vitest';
import { fmtDate, fmtDateTime, fmtNum, termLabel } from './format';

describe('fmtNum', () => {
  it('shows a dash for a missing value, never zero', () => {
    expect(fmtNum(null)).toBe('—');
    expect(fmtNum(undefined)).toBe('—');
  });

  it('keeps zero as a real value', () => {
    expect(fmtNum(0)).toBe('0');
  });

  it('rounds to the requested digits', () => {
    expect(fmtNum(73.456)).toBe('73');
    expect(fmtNum(73.456, 1)).toBe('73.5');
    expect(fmtNum(3, 2)).toBe('3.00');
  });
});

describe('dates', () => {
  it('shows a dash when there is no date', () => {
    expect(fmtDate(null)).toBe('—');
    expect(fmtDate('')).toBe('—');
    expect(fmtDateTime(undefined)).toBe('—');
  });

  // The text follows the reader's locale, so only check that a real date is not shown as missing
  it('formats a timestamp instead of showing it as missing', () => {
    expect(fmtDate('2026-11-19T10:00:00Z')).not.toBe('—');
    expect(fmtDateTime('2026-11-19T10:00:00Z')).not.toBe('—');
  });
});

describe('termLabel', () => {
  it('names the academic year and the term', () => {
    expect(termLabel(2026, 1)).toBe('2026-2027 · Term 1');
  });
});
