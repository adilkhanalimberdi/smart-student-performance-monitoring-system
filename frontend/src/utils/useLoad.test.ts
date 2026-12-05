import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLoad } from './useLoad';
import { forgetAllAnswers } from './responseCache';

describe('useLoad', () => {
  afterEach(() => forgetAllAnswers());

  it('waits while disabled and loads once enabled, so it never shows data for the wrong request', async () => {
    const loader = vi.fn((term: string) => Promise.resolve(`courses of ${term}`));
    const { result, rerender } = renderHook(
      ({ term, isEnabled }) => useLoad(() => loader(term), [term], { isEnabled }),
      { initialProps: { term: 'default', isEnabled: false } }
    );

    expect(loader).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ data: null, loading: true });

    rerender({ term: '2026-1', isEnabled: true });
    await waitFor(() => expect(result.current.data).toBe('courses of 2026-1'));
    expect(loader).toHaveBeenCalledTimes(1);
    expect(loader).toHaveBeenCalledWith('2026-1');
  });

  it('shows the remembered answer at once on the next visit and still replaces it with a fresh one', async () => {
    const first = renderHook(() => useLoad(() => Promise.resolve('old'), [], { cacheAs: 'dashboard' }));
    await waitFor(() => expect(first.result.current.data).toBe('old'));
    first.unmount();

    let answer!: (value: string) => void;
    const loader = vi.fn(() => new Promise<string>(resolve => { answer = resolve; }));
    const second = renderHook(() => useLoad(loader, [], { cacheAs: 'dashboard' }));

    expect(second.result.current).toMatchObject({ data: 'old', loading: false });
    expect(loader).toHaveBeenCalledTimes(1);
    answer('fresh');
    await waitFor(() => expect(second.result.current.data).toBe('fresh'));
  });

  it('remembers each request apart and forgets everything on sign-out', async () => {
    const { result, rerender, unmount } = renderHook(
      ({ term }) => useLoad(() => Promise.resolve(`courses of ${term}`), [term], { cacheAs: 'courses' }),
      { initialProps: { term: '2026-1' } }
    );
    await waitFor(() => expect(result.current.data).toBe('courses of 2026-1'));
    rerender({ term: '2025-2' });
    await waitFor(() => expect(result.current.data).toBe('courses of 2025-2'));

    // Back to the first term: its own answer shows before the server replies, never the other term's
    rerender({ term: '2026-1' });
    expect(result.current.data).toBe('courses of 2026-1');
    unmount();

    forgetAllAnswers();
    const afterSignOut = renderHook(() => useLoad(() => new Promise<string>(() => {}), ['2026-1'], { cacheAs: 'courses' }));
    expect(afterSignOut.result.current).toMatchObject({ data: null, loading: true });
  });
});
