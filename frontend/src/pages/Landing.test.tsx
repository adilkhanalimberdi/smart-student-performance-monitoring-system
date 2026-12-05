import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Landing } from './Landing';

describe('Landing', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('explains how it works, who it is for and answers questions, each one opening on its own', () => {
    render(<Landing />);

    expect(screen.getByRole('heading', { level: 2, name: /From SDU to one number/ })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'One picture for everyone involved' })).toBeTruthy();
    // The demos say what they show, since their animated parts are hidden from screen readers
    expect(screen.getByRole('figure', { name: /An example risk score: 22 \+ 7 \+ 6 = 35/ })).toBeTruthy();
    const question = screen.getByText('Does SPMS see my SDU password?');
    const details = question.closest('details')!;
    expect(details.open).toBe(false);
    fireEvent.click(question);
    expect(details.open).toBe(true);
  });

  it('takes the reader back up to the form and onto the SDU button, at once for reduced motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
    const button = document.createElement('button');
    button.id = 'sign-in-sdu';
    document.body.append(button);
    render(<Landing />);

    // The floating one is hidden at the top of the page; the closing call is always there
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    expect(document.activeElement).toBe(button);
    button.remove();
  });
});
