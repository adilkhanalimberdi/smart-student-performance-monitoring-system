import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RiskPoint } from '../types';
import { TrendChart } from './TrendChart';
import { changeText, nearestIndex } from '../utils/trendChart';

const points: RiskPoint[] = [
  { computedAt: '2026-12-01T09:00:00Z', score: 22, level: 'LOW' },
  { computedAt: '2026-12-03T09:00:00Z', score: 34.4, level: 'MEDIUM' },
  { computedAt: '2026-12-05T09:00:00Z', score: 30.2, level: 'MEDIUM' },
];

describe('nearestIndex', () => {
  it('picks the point closest to the pointer and stays inside the chart', () => {
    // 3 points over 212 px: at 6, 106 and 206
    expect(nearestIndex(0, 212, 3)).toBe(0);
    expect(nearestIndex(70, 212, 3)).toBe(1);
    expect(nearestIndex(170, 212, 3)).toBe(2);
    expect(nearestIndex(999, 212, 3)).toBe(2);
  });
});

describe('changeText', () => {
  it('says how the whole-point score moved since the point before', () => {
    expect(changeText(points, 0)).toBeNull();
    expect(changeText(points, 1)).toMatch(/^\+12 since /);
    expect(changeText(points, 2)).toMatch(/^−4 since /);
    expect(changeText([points[1], { ...points[2], score: 34 }], 1)).toMatch(/^no change since /);
  });
});

describe('TrendChart', () => {
  it('reads each point with the arrow keys once focused, starting from the latest', () => {
    render(<TrendChart points={points} />);
    const chart = screen.getByRole('group');

    fireEvent.focus(chart);
    expect(screen.getByRole('status').textContent).toContain('30');
    fireEvent.keyDown(chart, { key: 'ArrowLeft' });
    expect(screen.getByRole('status').textContent).toContain('34');
    expect(screen.getByRole('status').textContent).toContain('Medium');
    fireEvent.blur(chart);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
