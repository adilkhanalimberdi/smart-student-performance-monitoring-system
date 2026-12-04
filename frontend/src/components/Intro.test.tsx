import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTRO_SEEN_KEY, Intro } from './Intro';

function allowMotion(isReduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: isReduced && query.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
}

describe('Intro', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('plays on the first open of the tab and not again after a reload', () => {
    allowMotion(false);
    const { unmount } = render(<Intro />);
    expect(screen.getByTestId('intro')).toBeInTheDocument();
    expect(sessionStorage.getItem(INTRO_SEEN_KEY)).toBe('1');
    unmount();

    render(<Intro />);
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });

  it('never plays with reduced motion', () => {
    allowMotion(true);
    render(<Intro />);
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });

  it('gets out of the way on a key press', () => {
    allowMotion(false);
    render(<Intro />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('intro')).not.toBeInTheDocument();
  });
});
