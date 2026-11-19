import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RiskDot, RiskIndicator } from './ui';

describe('RiskIndicator', () => {
  it('names the level in words, not only by color', () => {
    render(<RiskIndicator level="high" />);

    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('shows only the colored dot in table cells', () => {
    const { container } = render(<RiskDot level="medium" />);

    expect(screen.queryByText('Medium')).not.toBeInTheDocument();
    expect(container.querySelector('.bg-risk-medium')).toBeInTheDocument();
  });
});
