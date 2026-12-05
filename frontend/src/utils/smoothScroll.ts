import { useEffect } from 'react';

/** Share of the remaining distance covered each frame: lower is slower and softer (the owner asked for slow, D36). */
const EASE = 0.035;
/** A wheel notch moves the page less than the browser would, so the reader has time to watch each block come in. */
const WHEEL_FACTOR = 0.7;
const LINE_HEIGHT = 16;

/** The next shown position on the way to `target`; lands exactly on it once under half a pixel away. */
export function nextPosition(current: number, target: number, ease = EASE): number {
  const next = current + (target - current) * ease;
  return Math.abs(target - next) < 0.5 ? target : next;
}

/** A wheel event's distance in pixels, whether it counts pixels, lines or pages. */
export function wheelDistance(event: Pick<WheelEvent, 'deltaY' | 'deltaMode'>, pageHeight: number): number {
  if (event.deltaMode === 1) return event.deltaY * LINE_HEIGHT;
  if (event.deltaMode === 2) return event.deltaY * pageHeight;
  return event.deltaY;
}

let glideTo: ((top: number) => void) | null = null;

/** Scrolls the page to `top`, gliding when smooth scrolling is on, and at once for reduced motion. */
export function scrollPageTo(top: number) {
  if (glideTo) {
    glideTo(top);
    return;
  }
  const isReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: isReduced ? 'auto' : 'smooth' });
}

/**
 * Slow, soft scrolling for the mouse wheel while the component is on screen. Touch, the keyboard and the scrollbar keep
 * the browser's own scrolling; nothing changes under reduced motion or on touch screens, and Ctrl + wheel still zooms.
 */
export function useSmoothScroll() {
  useEffect(() => {
    const isReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (isReduced || isTouch || typeof requestAnimationFrame === 'undefined') return;

    let current = window.scrollY;
    let target = current;
    let frame = 0;

    const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;
    const step = () => {
      current = nextPosition(current, target);
      window.scrollTo(0, current);
      frame = current === target ? 0 : requestAnimationFrame(step);
    };
    const glide = (top: number) => {
      target = Math.max(0, Math.min(maxScroll(), top));
      if (!frame) {
        current = window.scrollY;
        frame = requestAnimationFrame(step);
      }
    };
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.defaultPrevented) return;
      event.preventDefault();
      glide((frame ? target : window.scrollY) + wheelDistance(event, window.innerHeight) * WHEEL_FACTOR);
    };
    // The keyboard, the scrollbar or find-in-page moved the page: start the next glide from there
    const onScroll = () => {
      if (!frame) current = target = window.scrollY;
    };

    glideTo = glide;
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      glideTo = null;
      cancelAnimationFrame(frame);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
}
