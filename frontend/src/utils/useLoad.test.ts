import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useLoad } from './useLoad';

describe('useLoad', () => {
  it('waits while disabled and loads once enabled, so it never shows data for the wrong request', async () => {
    const loader = vi.fn((term: string) => Promise.resolve(`courses of ${term}`));
    const { result, rerender } = renderHook(
      ({ term, isEnabled }) => useLoad(() => loader(term), [term], isEnabled),
      { initialProps: { term: 'default', isEnabled: false } }
    );

    expect(loader).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ data: null, loading: true });

    rerender({ term: '2026-1', isEnabled: true });
    await waitFor(() => expect(result.current.data).toBe('courses of 2026-1'));
    expect(loader).toHaveBeenCalledTimes(1);
    expect(loader).toHaveBeenCalledWith('2026-1');
  });
});
