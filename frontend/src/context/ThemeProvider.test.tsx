import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './useTheme';

function Toggle() {
  const { theme, toggleTheme } = useTheme();
  return <button type="button" onClick={toggleTheme}>{theme}</button>;
}

describe('ThemeProvider', () => {
  let pending: (() => void)[] = [];

  beforeEach(() => {
    localStorage.setItem('theme', 'light');
    pending = [];
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    // A cross-fade that takes its snapshot later, as the browser does
    Object.assign(document, { startViewTransition: (update: () => void) => { pending.push(update); } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'startViewTransition');
    document.documentElement.classList.remove('dark');
  });

  it('cross-fades into the other theme', () => {
    render(<ThemeProvider><Toggle /></ThemeProvider>);
    act(() => screen.getByRole('button').click());
    act(() => pending.forEach(update => update()));

    expect(screen.getByRole('button')).toHaveTextContent('dark');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('colours the phone browser bar for the chosen theme, whatever the system setting', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#2f4558';
    meta.media = '(prefers-color-scheme: light)';
    document.head.appendChild(meta);
    render(<ThemeProvider><Toggle /></ThemeProvider>);
    act(() => screen.getByRole('button').click());
    act(() => pending.forEach(update => update()));

    expect(meta.content).toBe('#0a0e17');
    meta.remove();
  });

  it('comes back to the first theme after two quick toggles', () => {
    render(<ThemeProvider><Toggle /></ThemeProvider>);
    act(() => {
      screen.getByRole('button').click();
      screen.getByRole('button').click();
    });
    act(() => pending.forEach(update => update()));

    expect(screen.getByRole('button')).toHaveTextContent('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
