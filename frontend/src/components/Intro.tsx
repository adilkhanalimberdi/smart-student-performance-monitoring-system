import { useEffect, useState } from 'react';
import { canAnimate } from '../utils/useCountUp';

/** Kept for the tab only: a reload (F5) skips the intro, a new tab or a new visit shows it again. */
export const INTRO_SEEN_KEY = 'sspms_intro_seen';
// Longer than the whole CSS timeline (draw, hold, lift), in case the end of the animation is never reported
const SAFETY_MS = 2600;

function hasSeenIntro(): boolean {
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    // Storage blocked: better no intro than one on every reload
    return true;
  }
}

/**
 * The opening of the site: the mark draws itself on the ink panel, the name rises next to it, then the panel lifts and
 * shows the page that loaded underneath. Once per tab, never with reduced motion; a click or any key skips it.
 */
export function Intro() {
  const [isPlaying, setIsPlaying] = useState(() => canAnimate() && !hasSeenIntro());

  useEffect(() => {
    if (!isPlaying) return;
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch (error) {
      console.warn('Could not remember the intro', error);
    }
    const finish = () => setIsPlaying(false);
    const timer = window.setTimeout(finish, SAFETY_MS);
    window.addEventListener('keydown', finish);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', finish);
    };
  }, [isPlaying]);

  if (!isPlaying) return null;
  return (
    <div
      aria-hidden
      data-testid="intro"
      className="intro ink-panel fixed inset-0 z-[400] flex items-center justify-center cursor-pointer"
      onClick={() => setIsPlaying(false)}
      onAnimationEnd={event => { if (event.animationName === 'intro-lift') setIsPlaying(false); }}
    >
      <div className="flex items-center gap-5">
        <svg width={64} height={64} viewBox="0 0 26 26" className="shrink-0 overflow-visible">
          <rect className="intro-draw" pathLength={1} x="1" y="1" width="24" height="24" rx="3" fill="none" stroke="var(--fg)" strokeWidth="1.6" />
          <path className="intro-draw intro-draw-late" pathLength={1} d="M6 18h14" stroke="var(--fg)" strokeWidth="1.6" />
          <circle className="intro-dot" cx="15" cy="11" r="3.2" fill="var(--accent)" />
        </svg>
        <div className="intro-word">
          <div className="font-display font-bold text-[44px] leading-none tracking-[-0.03em] text-fg">SPMS</div>
          <div className="mt-2 text-sm text-fg-2">Student performance, explained</div>
        </div>
      </div>
    </div>
  );
}
