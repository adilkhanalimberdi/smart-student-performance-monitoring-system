import { describe, expect, it } from 'vitest';
import { dayHeading, fmtTime, fmtDate, fmtDateTime, fmtGpa, fmtNum, fmtPercent, fmtRelative, fmtRiskScore, riskLevelText, termLabel, fmtGrade } from './format';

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

describe('redesign formats', () => {
  const now = new Date('2026-11-20T12:00:00');

  it('shows risk scores as whole numbers out of 100', () => {
    expect(fmtRiskScore(62)).toBe('62 / 100');
    expect(fmtRiskScore(61.6)).toBe('62 / 100');
    expect(fmtRiskScore(null)).toBe('—');
  });

  it('names the risk level in words', () => {
    expect(riskLevelText('MEDIUM')).toBe('Medium risk');
    expect(riskLevelText('low')).toBe('Low risk');
    expect(riskLevelText(null)).toBe('Risk not calculated');
  });

  it('shows a decimal in percents only below 10', () => {
    expect(fmtPercent(22.4)).toBe('22%');
    expect(fmtPercent(2.5)).toBe('2.5%');
    expect(fmtPercent(2)).toBe('2%');
    expect(fmtPercent(0)).toBe('0%');
    expect(fmtPercent(undefined)).toBe('—');
  });

  it('keeps two decimals in a GPA', () => {
    expect(fmtGpa(3.1)).toBe('3.10');
    expect(fmtGpa(null)).toBe('—');
  });

  it('says how long ago within a week, a short date after', () => {
    expect(fmtRelative('2026-11-20T11:59:40', now)).toBe('just now');
    expect(fmtRelative('2026-11-20T11:35:00', now)).toBe('25 min ago');
    expect(fmtRelative('2026-11-20T09:30:00', now)).toBe('2 h ago');
    expect(fmtRelative('2026-11-17T12:00:00', now)).toBe('3 d ago');
    expect(fmtRelative('2026-11-02T12:00:00', now)).toBe('2 Nov');
    expect(fmtRelative('2025-11-02T12:00:00', now)).toBe('2 Nov 2025');
  });

  it('writes times in 24 hours', () => {
    expect(fmtDateTime('2026-11-19T14:02:00')).toBe('19 Nov 2026, 14:02');
    expect(fmtDate('2026-11-19T14:02:00')).toBe('19 Nov 2026');
  });
});

describe('day headings', () => {
  const now = new Date('2026-11-20T09:00:00');

  it('says Today, Yesterday, then the date', () => {
    expect(dayHeading('2026-11-20T00:10:00', now)).toBe('Today');
    expect(dayHeading('2026-11-19T23:50:00', now)).toBe('Yesterday');
    expect(dayHeading('2026-11-12T10:00:00', now)).toBe('12 Nov');
    expect(fmtTime('2026-11-12T08:05:00')).toBe('08:05');
  });
});

describe('fmtGrade', () => {
  it('keeps one decimal only when there is one', () => {
    expect(fmtGrade(95)).toBe('95');
    expect(fmtGrade(54.5)).toBe('54.5');
    expect(fmtGrade(71.26)).toBe('71.3');
    expect(fmtGrade(null)).toBe('—');
  });
});
