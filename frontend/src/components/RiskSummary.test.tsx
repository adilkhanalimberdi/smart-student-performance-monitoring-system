import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RiskDriver } from '../types';
import { RiskSummary } from './RiskSummary';

const drivers: RiskDriver[] = [
  { metric: 'ABSENCE', level: 'MEDIUM', points: 22, value: 20, course: 'CSS 216', courseValue: 20, warn: 15, crit: 25 },
  { metric: 'GPA', level: 'LOW', points: 13, value: 3.13, course: null, courseValue: null, warn: 15, crit: 25 },
];

describe('RiskSummary', () => {
  it('is one region named by its headline, with the level, the breakdown and the actions', () => {
    render(
      <RiskSummary level="medium" score={35} drivers={drivers} headline="Your risk is 35." asOf="Based on data from 5 Dec" actions={<button>See courses</button>} />,
    );
    const region = screen.getByRole('region', { name: 'Your risk is 35.' });
    expect(screen.getByRole('heading', { level: 1, name: 'Your risk is 35.' })).toBeTruthy();
    expect(region.textContent).toContain('Medium risk');
    expect(region.textContent).toContain('Based on data from 5 Dec');
    expect(region.textContent).toContain('How the score is made');
    // The level is named once, in the strip, not again under the total
    expect(region.textContent!.match(/Medium risk/g)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'See courses' })).toBeTruthy();
  });

  it('says the risk is not known and shows no breakdown without a score', () => {
    render(<RiskSummary level={null} headingAs="h2" headline="Not enough data from SDU yet." />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Not enough data from SDU yet.');
    expect(screen.getByText('Risk not calculated yet')).toBeTruthy();
    expect(screen.queryByText('How the score is made')).toBeNull();
  });
});
