import { useEffect, useRef, useState } from 'react';

const isMotionReduced = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/** True once the element has been on screen; it stays true, so what came in does not leave again. */
export function useSeen<T extends HTMLElement>(margin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null);
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setIsSeen(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsSeen(true);
        observer.disconnect();
      }
    }, { rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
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
