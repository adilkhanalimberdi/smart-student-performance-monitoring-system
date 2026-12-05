import { cn } from '../../utils/cn';
import { useParallax } from './useLandingMotion';

/*
 * Figures from the app drifting faintly behind the landing at different depths: the nearer ones move more with the
 * scroll. Decoration only, kept to the margins and left out where the screen has none to spare.
 */
const GLYPHS = [
  { text: '= 35', top: 260, side: 'right', offset: 1.5, depth: 0.18, className: 'text-2xl' },
  { text: '20%', top: 820, side: 'left', offset: 1.5, depth: 0.32, className: 'text-3xl' },
  { text: '≥ 30', top: 1240, side: 'right', offset: 2, depth: 0.12, className: 'text-base' },
  { text: '3.13', top: 1720, side: 'left', offset: 2, depth: 0.24, className: 'text-xl' },
  { text: '09:00', top: 2350, side: 'right', offset: 1.5, depth: 0.2, className: 'text-sm' },
  { text: '/start', top: 2900, side: 'left', offset: 1.5, depth: 0.28, className: 'text-base' },
  { text: '+8', top: 3450, side: 'right', offset: 2, depth: 0.16, className: 'text-3xl' },
  { text: '25%', top: 4050, side: 'left', offset: 1.5, depth: 0.3, className: 'text-3xl' },
  { text: '≥ 60', top: 4600, side: 'right', offset: 2, depth: 0.14, className: 'text-base' },
  { text: '0–100', top: 5150, side: 'left', offset: 1.5, depth: 0.22, className: 'text-sm' },
] as const;

function Glyph({ glyph, index }: { glyph: typeof GLYPHS[number]; index: number }) {
  const ref = useParallax<HTMLDivElement>(-glyph.depth);
  return (
    <div ref={ref} className="absolute" style={{ top: glyph.top, [glyph.side]: `${glyph.offset}%` }}>
      <span className={cn('ledger-glyph block font-mono text-fg-3 whitespace-nowrap', glyph.className)} style={{ animationDelay: `${-index * 1.7}s` }}>
        {glyph.text}
      </span>
    </div>
  );
}

export function LedgerGlyphs() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 pointer-events-none hidden xl:block">
      {GLYPHS.map((glyph, i) => <Glyph key={glyph.text} glyph={glyph} index={i} />)}
    </div>
  );
}

/** A step's number, huge and outlined, drifting behind its text. */
export function GhostNumber({ number }: { number: string }) {
  const ref = useParallax<HTMLSpanElement>(-0.14);
  return (
    <span ref={ref} aria-hidden className="ghost-number absolute -z-10 -top-16 -left-6 hidden md:block font-display font-bold text-[220px] leading-none tracking-[-0.06em] pointer-events-none select-none">
      {number}
    </span>
  );
}
