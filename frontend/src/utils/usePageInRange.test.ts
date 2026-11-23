import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePageInRange } from './usePageInRange';

const page = (number: number, totalPages: number) => ({ size: 20, number, totalElements: totalPages * 20, totalPages });

describe('usePageInRange', () => {
  it('moves back to the last page from past the end', () => {
    const setPage = vi.fn();
    renderHook(() => usePageInRange(page(3, 2), setPage));

    expect(setPage).toHaveBeenCalledWith(1);
  });

  it('moves to the first page when the list became empty', () => {
    const setPage = vi.fn();
    renderHook(() => usePageInRange(page(2, 0), setPage));

    expect(setPage).toHaveBeenCalledWith(0);
  });

  it('leaves a page inside the list alone', () => {
    const setPage = vi.fn();
    renderHook(() => usePageInRange(page(1, 2), setPage));
    renderHook(() => usePageInRange(undefined, setPage));

    expect(setPage).not.toHaveBeenCalled();
  });
});
