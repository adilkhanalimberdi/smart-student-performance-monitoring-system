import { useEffect, useRef, useState } from 'react';

const isMotionReduced = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// Every shown block that should replay is checked in one pass per frame on scroll, however the page moved: a jump back
// to the top skips the screen entirely, so an observer would never see those blocks leave downwards
const belowScreenChecks = new Set<() => void>();
let checkFrame = 0;
function checkAllBelowScreen() {
  if (checkFrame) return;
  checkFrame = requestAnimationFrame(() => {
    checkFrame = 0;
    belowScreenChecks.forEach(check => check());
  });
}

function watchBelowScreen(check: () => void) {
  if (belowScreenChecks.size === 0) window.addEventListener('scroll', checkAllBelowScreen, { passive: true });
  belowScreenChecks.add(check);
  return () => {
    belowScreenChecks.delete(check);
    if (belowScreenChecks.size === 0) window.removeEventListener('scroll', checkAllBelowScreen);
  };
}

/**
 * True once the element has come up into view, and false again once it is wholly below the screen: going back up and
 * scrolling down again plays its entrance anew. Scrolling past it upwards keeps it shown, so nothing vanishes in view.
 */
export function useSeen<T extends HTMLElement>(margin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null);
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setIsSeen(true);
      return;
    }
    const show = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setIsSeen(true);
    }, { rootMargin: margin });
    show.observe(element);
    const stopWatching = watchBelowScreen(() => {
      if (element.getBoundingClientRect().top > window.innerHeight) setIsSeen(false);
    });
    return () => {
      show.disconnect();
      stopWatching();
    };
  }, [margin]);
  return [ref, isSeen] as const;
}

/** True while the element is on screen, so a looping demo only runs where someone can see it. */
export function useOnScreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [isOnScreen, setIsOnScreen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setIsOnScreen(entry.isIntersecting));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, isOnScreen] as const;
}

/** Calls `onFrame` on every scroll and resize, at most once a frame; nothing under reduced motion. */
function useScrollFrame(onFrame: () => void) {
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });
  useEffect(() => {
    if (isMotionReduced()) return;
    let frame = 0;
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        callback.current();
      });
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
}

/** Moves the element slightly against the scroll, so it seems to float a layer above the page. */
export function useParallax<T extends HTMLElement>(strength = 0.06) {
  const ref = useRef<T>(null);
  useScrollFrame(() => {
    const element = ref.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    const offset = (box.top + box.height / 2 - window.innerHeight / 2) * strength;
    element.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
  });
  return ref;
}

/** Writes how far the reader has come through the element (0..1) into its `--progress` CSS variable. */
export function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useScrollFrame(() => {
    const element = ref.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    const progress = (window.innerHeight * 0.6 - box.top) / box.height;
    element.style.setProperty('--progress', String(Math.min(1, Math.max(0, progress))));
  });
  return ref;
}

/** The whole page's scroll progress (0..1) in the element's `--progress`, for the bar along the top. */
export function usePageProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useScrollFrame(() => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    ref.current?.style.setProperty('--progress', String(scrollable > 0 ? window.scrollY / scrollable : 0));
  });
  return ref;
}
