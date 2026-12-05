import React from 'react';
import { Link } from 'react-router-dom';
import type { RiskDriver, RiskLevel, RiskLevels } from '../types';
import { cn } from '../utils/cn';
import { fmtPercent } from '../utils/format';
import { equationParts } from '../utils/riskText';
import { useCountUp } from '../utils/useCountUp';
import { RiskIndicator } from './ui';
import { Skeleton } from './skeleton';

// The formula's defaults, for a server that does not send its levels yet (V12 and older)
const DEFAULT_LEVELS: RiskLevels = { medium: 30, high: 60 };

/** A quiet label over a figure or a column. */
export function Kicker({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('text-[13px] font-medium text-fg-2', className)}>{children}</div>;
}

/**
 * A figure written as text ("62", "3.5") that counts up to its value when it appears. While it counts, the final value
 * holds the box (hidden), the counting digits are drawn over it and screen readers get only the final value, so nothing
 * beside it moves and nobody hears a passing number. Text that is not a number is shown as it is.
 */
export function CountUp({ text }: { text: string }) {
  const digits = text.split('.')[1]?.length ?? 0;
  const shown = useCountUp(Number(text), digits);
  if (!Number.isFinite(Number(text)) || shown === text) return <>{text}</>;
  return (
    <span className="relative inline-block">
      <span className="invisible">{text}</span>
      <span aria-hidden className="absolute left-0 top-0">{shown}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** A section: heading above a 2 px rule, an optional link or note on the right. */
export function Section({ title, aside, children, className, id }: {
  title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; id?: string;
}) {
  const headingId = React.useId();
  return (
    <section aria-labelledby={headingId} id={id} className={cn('mt-14 first:mt-0', className)}>
      <div className="flex items-baseline justify-between gap-4 pb-2.5 border-b-2 border-rule">
        <h2 id={headingId} className="m-0 font-display font-semibold text-2xl tracking-[-0.01em] text-fg">{title}</h2>
        {aside && <div className="text-sm text-fg-2 text-right">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

/** "All courses →" at the right of a section heading. */
export function SectionLink({ to, children }: { to: string; children: React.ReactNode }) {
  return <Link to={to} className="text-accent font-medium no-underline hover:underline">{children}</Link>;
}

/** A labelled figure: kicker, a large number, a quiet line under it. */
export function Figure({ label, value, sub, className }: {
  label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode; className?: string;
}) {
  return (
    <div className={className}>
      <Kicker>{label}</Kicker>
      <div className="mt-1.5 font-display text-[28px] sm:text-[32px] leading-[1.15] tracking-[-0.01em] text-fg">{value}</div>
      {sub && <div className="mt-0.5 text-sm text-fg-2">{sub}</div>}
    </div>
  );
}

/** Figures side by side between rules; stacked on phones. */
export function FigureRow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-3 border-t-2 border-rule', className)}>
      {React.Children.map(children, child => child && (
        <div className="py-4 sm:pt-5 sm:pb-1 sm:pr-6 border-b border-line sm:border-b-0 sm:[&+&]:pl-6 sm:[&+&]:border-l">{child}</div>
      ))}
    </div>
  );
}

/**
 * The score as the sum of its parts (D32), written as a column sum on paper: each part on its own row with what it comes
 * from, a rule, and the total under it. Parts and total both come from the server; nothing is summed here.
 * `isLevelShown`: false when the level is already named around it, as in RiskSummary.
 */
export function RiskEquation({ drivers, score, level, isLevelShown = true, className }: {
  drivers: RiskDriver[]; score: number; level: RiskLevel; isLevelShown?: boolean; className?: string;
}) {
  const parts = equationParts(drivers, score);
  const total = Math.round(Number(score));
  // Parts with a decimal ("22.5") keep the total's units under theirs: an invisible ".0" of the parts' size pads it
  const hasDecimals = parts.some(part => part.points.includes('.'));
  return (
    <div className={cn('grid grid-cols-[1.25rem_auto_minmax(0,1fr)] items-baseline max-w-[640px]', className)}>
      {parts.map((part, index) => (
        <React.Fragment key={part.metric}>
          {index > 0 && <div aria-hidden className="col-span-3 h-px bg-line" />}
          <span aria-hidden className="py-3 text-lg text-fg-3">{index > 0 ? '+' : ''}</span>
          <span className="py-3 pr-5 sm:pr-8 text-right font-display text-[26px] sm:text-[30px] leading-none tabular-nums text-fg">
            <CountUp text={part.points} />
          </span>
          <span className="py-3 flex flex-wrap gap-x-2.5 leading-snug">
            <span className="font-medium text-fg">{part.label}</span>
            <span className="text-fg-2">{part.detail}</span>
          </span>
        </React.Fragment>
      ))}
      {parts.length > 0 && <div aria-hidden className="col-start-1 col-span-2 h-0.5 bg-rule" />}
      <span aria-hidden className="col-start-1" />
      <span className="pt-3 pr-5 sm:pr-8 text-right font-display font-medium text-[44px] sm:text-[52px] leading-none tracking-[-0.01em] tabular-nums text-fg">
        <CountUp text={String(total)} />
        {hasDecimals && <span aria-hidden className="invisible text-[26px] sm:text-[30px] tracking-normal">.0</span>}
      </span>
      <span className="pt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-fg-2">out of 100</span>
        {isLevelShown && <RiskIndicator level={level} suffix=" risk" />}
      </span>
    </div>
  );
}

/** The 0-100 line with the formula's Medium and High thresholds and the student's position. */
export function RiskScale({ score, levels, className }: { score: number; levels?: RiskLevels | null; className?: string }) {
  const { medium, high } = levels ?? DEFAULT_LEVELS;
  const position = Math.min(100, Math.max(0, Number(score)));
  const zones = [
    { name: 'low', label: 'Low', from: 0, to: Number(medium) },
    { name: 'medium', label: `Medium from ${Math.round(medium)}`, from: Number(medium), to: Number(high) },
    { name: 'high', label: `High from ${Math.round(high)}`, from: Number(high), to: 100 },
  ];
  return (
    <div
      role="img"
      aria-label={`Score ${Math.round(position)} on a scale of 100; medium from ${Math.round(medium)}, high from ${Math.round(high)}`}
      className={cn('relative h-12', className)}
    >
      <div className="absolute inset-x-0 top-[18px] h-0.5 bg-line" />
      <div className="grow-x absolute left-0 top-[17px] h-1 bg-fg" style={{ width: `${position}%` }} />
      {([['medium', medium], ['high', high]] as const).map(([name, mark]) => <span key={name} className="absolute top-2.5 w-px h-[18px] bg-fg-3" style={{ left: `${mark}%` }} />)}
      {zones.map(zone => (
        <span
          key={zone.name}
          className="absolute top-[30px] -translate-x-1/2 text-xs text-fg-3 whitespace-nowrap max-sm:[&:not(:first-child)]:text-[11px]"
          style={{ left: `${(zone.from + zone.to) / 2}%` }}
        >
          {zone.label}
        </span>
      ))}
      {/* The dot's layer spans the whole line, so moving the layer by minus the position starts the dot at 0 */}
      <div className="slide-in absolute inset-x-0 top-[9px] h-5" style={{ '--slide-from': `-${position}%` } as React.CSSProperties}>
        <span className="absolute top-0 -ml-2.5 w-5 h-5 rounded-full bg-accent shadow-[0_0_0_5px_var(--surface,var(--bg))]" style={{ left: `${position}%` }} />
      </div>
    </div>
  );
}

// Absences are drawn on a 0-30% track, wide enough for the usual limits and a little beyond
const TRACK_MAX = 30;

/**
 * Absences on a short track with the warning (thin mark) and the limit (thick mark); "—" when SDU sent none.
 * `isValueShown`: false when the percentage is already printed next to it.
 */
export function LimitTrack({ value, warn, crit, isValueShown = true, className }: {
  value: number | null | undefined; warn: number; crit: number; isValueShown?: boolean; className?: string;
}) {
  if (value == null) return <span className="text-fg-3" title="SDU sent no absences for this course">—</span>;
  const percent = Number(value);
  const max = Math.max(TRACK_MAX, crit + 5, percent);
  const color = percent >= crit ? 'bg-risk-high' : percent >= warn ? 'bg-risk-medium' : 'bg-fg-2';
  return (
    <div className={cn('flex items-center gap-3', className)}>
      {isValueShown && <span className="w-10 tabular-nums">{fmtPercent(percent)}</span>}
      <div
        role="img"
        aria-label={`${fmtPercent(percent)} of classes missed; warning at ${fmtPercent(warn)}, the limit is ${fmtPercent(crit)}`}
        className="relative flex-1 min-w-[80px] max-w-[180px] h-1 bg-line"
      >
        <div className={cn('grow-x absolute inset-y-0 left-0', color)} style={{ width: `${(Math.min(percent, max) / max) * 100}%` }} />
        <span className="absolute -top-[5px] w-px h-3.5 bg-fg-3" style={{ left: `${(warn / max) * 100}%` }} />
        <span className="absolute -top-[5px] w-0.5 h-3.5 bg-fg" style={{ left: `${(crit / max) * 100}%` }} />
      </div>
    </div>
  );
}

/** Placeholder of the column sum and the scale. */
export function EquationSkeleton() {
  return (
    <div aria-hidden>
      <div className="max-w-[640px] space-y-4">
        {[0, 1, 2].map(row => (
          <div key={row} className="flex items-center gap-6 pl-5"><Skeleton className="h-7 w-14" /><Skeleton className="h-4 w-56 max-w-full" /></div>
        ))}
        <div className="flex items-center gap-6 pl-5 pt-2"><Skeleton className="h-12 w-20" /><Skeleton className="h-4 w-24" /></div>
      </div>
      <Skeleton className="h-1 w-full mt-10" />
    </div>
  );
}
