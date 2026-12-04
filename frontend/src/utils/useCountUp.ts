import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 700;

const easeOut = (progress: number) => 1 - (1 - progress) ** 3;

/**
 * Whether motion is allowed and will be seen. False where it cannot be asked (tests, old browsers) and in a hidden tab,
 * where the browser pauses animation frames and a counter would stay at 0; then the final value shows at once.
 */
export function canAnimate(): boolean {
  return typeof window !== 'undefined'
    && document.visibilityState !== 'hidden'
    && typeof window.matchMedia === 'function'
    && typeof window.requestAnimationFrame === 'function'
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A number that counts from the value shown last (0 at first) to `target`, formatted with `digits` decimals. Shows
 * `target` at once when motion is off.
 */
export function useCountUp(target: number, digits = 0): string {
  const [isAnimated] = useState(canAnimate);
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (!isAnimated || !Number.isFinite(target)) return;
    const from = shownRef.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min(1, (now - start) / DURATION_MS);
      shownRef.current = from + (target - from) * easeOut(progress);
      setShown(shownRef.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [isAnimated, target]);

  const text = (isAnimated && Number.isFinite(target) ? shown : target).toFixed(digits);
  // Counting towards a negative value passes -0.3, which would print "-0"
  return Number(text) === 0 ? (0).toFixed(digits) : text;
}
