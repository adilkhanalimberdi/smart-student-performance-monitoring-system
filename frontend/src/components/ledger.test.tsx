import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { RiskDriver } from '../types';
import { CountUp, LimitTrack, RiskEquation, RiskScale } from './ledger';

const driver = (overrides: Partial<RiskDriver>): RiskDriver => ({
  metric: 'ABSENCE', level: 'LOW', points: 0, value: 0, course: null, courseValue: null, warn: 15, crit: 25, ...overrides,
});

describe('CountUp', () => {
  it('shows the final value as plain text when motion is off, and text that is not a number as it is', () => {
    const { container, rerender } = render(<CountUp text="3.5" />);
    expect(container).toHaveTextContent(/^3\.5$/);
    rerender(<CountUp text="—" />);
    expect(container).toHaveTextContent(/^—$/);
  });
});

describe('RiskEquation', () => {
  it('shows the parts and the total the server sent, without summing them itself', () => {
    render(
      <RiskEquation
        drivers={[driver({ metric: 'ABSENCE', points: 34, value: 22, course: 'Physics', courseValue: 22 }), driver({ metric: 'CURRENT_GRADE', points: 21, value: 54 })]}
        score={55}
        level="medium"
      />
    );

    expect(screen.getByText('34')).toBeInTheDocument();
    expect(screen.getByText('21')).toBeInTheDocument();
    expect(screen.getByText('55')).toBeInTheDocument();
    expect(screen.getByText('out of 100')).toBeInTheDocument();
    expect(screen.getByText('Medium risk')).toBeInTheDocument();
  });
});

describe('RiskScale', () => {
  it('names the score and the thresholds it is drawn with', () => {
    render(<RiskScale score={42} levels={{ medium: 35, high: 70 }} />);

    expect(screen.getByRole('img', { name: 'Score 42 on a scale of 100; medium from 35, high from 70' })).toBeInTheDocument();
    expect(screen.getByText('High from 70')).toBeInTheDocument();
  });
});

describe('LimitTrack', () => {
  it('describes absences against both limits', () => {
    render(<LimitTrack value={18} warn={15} crit={25} />);

    expect(screen.getByRole('img', { name: '18% of classes missed; warning at 15%, the limit is 25%' })).toBeInTheDocument();
  });

  it('shows a dash when SDU sent no absences', () => {
    render(<LimitTrack value={null} warn={15} crit={25} />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
