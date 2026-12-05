import React from 'react';
import { cn } from '../../utils/cn';
import { usePageProgress, useSeen } from './useLandingMotion';

type RevealFrom = 'below' | 'blur' | 'scale' | 'left' | 'right';

/** Comes into place the first time it scrolls into view: rising, sharpening, growing or sliding in from a side. */
export function Reveal({ children, className, delay = 0, from = 'below' }: {
  children: React.ReactNode; className?: string; delay?: number; from?: RevealFrom;
}) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={cn('reveal', `reveal-${from}`, isSeen && 'is-seen', className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Words that rise one after another out of their own line; `accent` marks one word in the accent color. */
export function RisingWords({ text, isSeen, accent, delay = 0 }: { text: string; isSeen: boolean; accent?: string; delay?: number }) {
  return (
    <span className={cn('rising', isSeen && 'is-seen')}>
      {text.split(' ').map((word, i, words) => (
        <React.Fragment key={i}>
          <span className="rising-word">
            <span className={cn(word.replace(/[.,]/g, '') === accent && 'text-accent')} style={{ transitionDelay: `${delay + i * 55}ms` }}>{word}</span>
          </span>
          {i < words.length - 1 && ' '}
        </React.Fragment>
      ))}
    </span>
  );
}

/** A section's heading: a small numbered kicker and a title whose words rise in. */
export function SectionHeading({ kicker, title, id, text }: { kicker: string; title: string; id: string; text?: string }) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="max-w-[760px]">
      <p className={cn('reveal reveal-below m-0 inline-flex items-center gap-2 font-mono text-xs text-accent', isSeen && 'is-seen')}>
        <span className="w-6 h-px bg-accent" aria-hidden />{kicker}
      </p>
      <h2 id={id} className="m-0 mt-3 font-display font-semibold text-[32px] sm:text-[44px] leading-[1.04] tracking-[-0.035em] scroll-mt-28 text-balance">
        <RisingWords text={title} isSeen={isSeen} delay={80} />
      </h2>
      {text && (
        <p className={cn('reveal reveal-below m-0 mt-4 text-[17px] text-fg-2 max-w-[620px]', isSeen && 'is-seen')} style={{ transitionDelay: '260ms' }}>
          {text}
        </p>
      )}
    </div>
  );
}

/** A thin accent line along the top of the window that fills as the page is read. */
export function PageProgressBar() {
  const ref = usePageProgress<HTMLDivElement>();
  return <div ref={ref} aria-hidden className="landing-progress fixed top-0 left-0 right-0 z-50 h-[2px] bg-accent origin-left" />;
}
