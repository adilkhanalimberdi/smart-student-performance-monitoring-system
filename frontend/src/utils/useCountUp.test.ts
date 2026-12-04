import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canAnimate, useCountUp } from './useCountUp';

function allowMotion(isReduced: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: isReduced && query.includes('reduce'), addEventListener() {}, removeEventListener() {} }));
}

describe('useCountUp', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('shows the final value at once when motion cannot be asked about or is reduced', () => {
    expect(canAnimate()).toBe(false);
    expect(renderHook(() => useCountUp(62)).result.current).toBe('62');

    allowMotion(true);
    expect(canAnimate()).toBe(false);
    expect(renderHook(() => useCountUp(3.5, 1)).result.current).toBe('3.5');
  });

  it('shows the final value at once in a hidden tab, where animation frames are paused', () => {
    allowMotion(false);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    expect(renderHook(() => useCountUp(62)).result.current).toBe('62');
    visibility.mockRestore();
  });

  it('counts up from zero and ends exactly on the value', () => {
    allowMotion(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { result } = renderHook(() => useCountUp(62));

    expect(result.current).toBe('0');
    act(() => { vi.advanceTimersByTime(200); });
    expect(Number(result.current)).toBeGreaterThan(0);
    expect(Number(result.current)).toBeLessThan(62);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(result.current).toBe('62');
  });
});
