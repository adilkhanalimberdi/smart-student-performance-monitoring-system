import { describe, expect, it } from 'vitest';
import { nextPosition, wheelDistance } from './smoothScroll';

describe('nextPosition', () => {
  it('covers a share of the way each frame and settles exactly on the target', () => {
    expect(nextPosition(0, 1000, 0.1)).toBe(100);
    expect(nextPosition(900, 1000, 0.1)).toBe(910);
    expect(nextPosition(999.6, 1000, 0.1)).toBe(1000);
    expect(nextPosition(1000, 0, 0.1)).toBe(900);
  });
});

describe('wheelDistance', () => {
  it('turns lines and pages into pixels', () => {
    expect(wheelDistance({ deltaY: 120, deltaMode: 0 }, 800)).toBe(120);
    expect(wheelDistance({ deltaY: 3, deltaMode: 1 }, 800)).toBe(48);
    expect(wheelDistance({ deltaY: -1, deltaMode: 2 }, 800)).toBe(-800);
  });
});
