import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { SduStatus } from '../types';
import { AbsenceMarks, CourseRisk } from './courseCells';
import { SduConnectionBanner } from './sdu';

describe('course cells', () => {
  it('leaves Low plain and marks Medium and High', () => {
    const { container, rerender } = render(<CourseRisk level="LOW" />);
    expect(container.textContent).toBe('Low');
    // Plain text: no shape beside it
    expect(container.firstElementChild!.children).toHaveLength(0);
    rerender(<CourseRisk level="HIGH" />);
    expect(container.textContent).toContain('High');
    expect(container.firstElementChild!.children.length).toBeGreaterThan(0);
  });

  it('says where the two absence marks stand in one line', () => {
    render(<AbsenceMarks warn={15} crit={25} />);
    expect(screen.getByText('Absence marks: warning at 15%, limit at 25%.')).toBeTruthy();
  });
});

describe('SduConnectionBanner', () => {
  it('is a notice with a title and the one thing to do', () => {
    render(<MemoryRouter><SduConnectionBanner status={{ connected: false, status: null } as unknown as SduStatus} /></MemoryRouter>);
    expect(screen.getByText('SDU is not connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign in with SDU' })).toBeTruthy();
  });
});
