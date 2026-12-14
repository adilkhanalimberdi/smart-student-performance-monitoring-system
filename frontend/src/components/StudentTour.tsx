import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { buttonClass } from '../utils/buttonClass';
import { cn } from '../utils/cn';
import {
  cutUnderCard, hasSeenTour, holeAround, markTourSeen, placeCard, STUDENT_TOUR, targetTop, TOUR_REQUESTED, type Box, type TourStep,
} from '../utils/tour';
import { Btn } from './ui';

// A page that has not shown the target by then (an error, no data from SDU) gets its card in the middle instead
const TARGET_WAIT_MS = 2000;

interface Layout {
  hole: Box | null;
  left: number;
  top: number;
}

/** The first target on the screen; the sidebar and the phone bar carry the same names, and only one of them is visible. */
function findTarget(names: string[]): HTMLElement | null {
  for (const name of names) {
    for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) return element;
    }
  }
  return null;
}

/** Scrolls the page so the target and the card can be seen together. The sidebar and the top bar never scroll. */
function bringIntoView(target: HTMLElement, cardHeight: number) {
  const { top, height } = target.getBoundingClientRect();
  const headerHeight = document.querySelector('header')?.offsetHeight ?? 0;
  const isInFrame = target.closest('aside, header') != null;
  const wanted = isInFrame ? 0 : top + window.scrollY - targetTop(height, cardHeight, window.innerHeight, headerHeight);
  const furthest = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const next = Math.round(Math.max(0, Math.min(wanted, furthest)));
  if (Math.abs(window.scrollY - next) > 1) window.scrollTo({ top: next, behavior: 'instant' });
}

function isSameLayout(a: Layout | null, b: Layout): boolean {
  return a != null && JSON.stringify(a) === JSON.stringify(b);
}

/** One step: the page dimmed and out of reach, its target lit, and the card next to it. */
function TourStepView({ step, number, total, onBack, onNext, onClose }: {
  step: TourStep;
  number: number;
  total: number;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const textId = useId();
  const overlayRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const isFirst = number === 1;
  const isLast = number === total;

  // Once, on opening: the app behind cannot be clicked, focused or read until the tour closes
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const app = document.getElementById('root');
    const overlay = overlayRef.current;
    const blockScroll = (event: Event) => {
      if (!cardRef.current?.contains(event.target as Node)) event.preventDefault();
    };
    app?.setAttribute('inert', '');
    nextRef.current?.focus();
    overlay?.addEventListener('wheel', blockScroll, { passive: false });
    overlay?.addEventListener('touchmove', blockScroll, { passive: false });
    return () => {
      app?.removeAttribute('inert');
      overlay?.removeEventListener('wheel', blockScroll);
      overlay?.removeEventListener('touchmove', blockScroll);
      opener?.focus({ preventScroll: true });
    };
  }, []);

  // Every frame, since the page under the tour still loads its data, plays its entrance and can be resized
  useEffect(() => {
    const startedAt = performance.now();
    let frame = 0;
    const follow = () => {
      const card = cardRef.current;
      const target = findTarget(step.targets);
      const isWaiting = !target && step.targets.length > 0 && performance.now() - startedAt < TARGET_WAIT_MS;
      if (card && !isWaiting) {
        const size = { width: card.offsetWidth, height: card.offsetHeight };
        const viewport = { width: document.documentElement.clientWidth, height: window.innerHeight };
        if (target) bringIntoView(target, size.height);
        const hole = target ? holeAround(target.getBoundingClientRect(), viewport) : null;
        const cardAt = placeCard(hole, size, viewport);
        const next = { hole: hole && cutUnderCard(hole, cardAt, size), ...cardAt };
        setLayout(current => (isSameLayout(current, next) ? current : next));
      }
      frame = window.requestAnimationFrame(follow);
    };
    frame = window.requestAnimationFrame(follow);
    return () => window.cancelAnimationFrame(frame);
  }, [step]);

  const handleKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
    if (event.key === 'ArrowRight') onNext();
    if (event.key === 'ArrowLeft' && !isFirst) onBack();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKey(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const hole = layout?.hole;
  return createPortal(
    <div ref={overlayRef} className="fixed inset-0 z-[200] overflow-hidden fade-in">
      {/* Its shadow is the dimming, so the area inside stays as it is; without a target it shrinks to nothing */}
      <div
        aria-hidden
        className={cn('tour-move absolute rounded-[6px]', hole ? 'tour-hole-lit' : 'tour-hole')}
        style={hole ?? { left: '50%', top: '50%', width: 0, height: 0 }}
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className={cn(
          'tour-move absolute w-[min(380px,calc(100vw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto bg-bg text-fg border border-line border-t-2 border-t-rule rounded-[4px] px-5 pt-4 pb-5',
          !layout && 'opacity-0'
        )}
        style={layout ? { left: layout.left, top: layout.top } : { left: 16, top: 16 }}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="text-[13px] text-fg-2">{step.page} · {number} of {total}</span>
          <button type="button" onClick={onClose} aria-label="Close the guide" className="shrink-0 -mr-2 p-2 bg-transparent border-0 text-fg-2 cursor-pointer rounded-[2px] hover:text-fg">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div aria-live="polite">
          <div key={step.id} className="fade-in">
            <h2 id={titleId} className="m-0 mt-1 font-display font-semibold text-xl leading-tight tracking-[-0.01em]">{step.title}</h2>
            <p id={textId} className="m-0 mt-2 text-[15px] leading-relaxed text-fg-2">{step.text}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2.5 mt-5">
          {isFirst
            ? <Btn variant="ghost" onClick={onClose} className="-ml-4">Skip</Btn>
            : <Btn variant="secondary" onClick={onBack}><ArrowLeft size={15} aria-hidden /> Back</Btn>}
          <button ref={nextRef} type="button" onClick={onNext} className={buttonClass('primary')}>
            {isFirst ? 'Start' : isLast ? 'Done' : 'Next'} {!isLast && <ArrowRight size={15} aria-hidden />}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * The guide for students: it walks through the pages and lights up one thing at a time. It opens by itself on the first
 * visit to Home, once per user and browser, and again from "Show guide" in the menu.
 */
export function StudentTour({ username }: { username: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [index, setIndex] = useState<number | null>(() => (hasSeenTour(username) ? null : 0));

  const goTo = (next: number) => {
    setIndex(next);
    // Replaced, so after the tour the browser's Back does not walk through its pages
    if (STUDENT_TOUR[next].path !== pathname) navigate(STUDENT_TOUR[next].path, { replace: true });
  };
  const close = () => {
    markTourSeen(username);
    setIndex(null);
  };
  const start = useEffectEvent(() => goTo(0));
  // The browser's Back leaves the page a step is about
  const closeOnBack = useEffectEvent(() => { if (index !== null && index > 0) close(); });

  useEffect(() => {
    const handleRequest = () => start();
    const handlePopState = () => closeOnBack();
    window.addEventListener(TOUR_REQUESTED, handleRequest);
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener(TOUR_REQUESTED, handleRequest);
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  if (index === null) return null;
  // Signed in to another page (a saved link): the tour waits for the first visit to Home
  if (index === 0 && pathname !== STUDENT_TOUR[0].path) return null;

  const isLast = index === STUDENT_TOUR.length - 1;
  return (
    <TourStepView
      step={STUDENT_TOUR[index]}
      number={index + 1}
      total={STUDENT_TOUR.length}
      onBack={() => goTo(index - 1)}
      onNext={() => (isLast ? close() : goTo(index + 1))}
      onClose={close}
    />
  );
}
