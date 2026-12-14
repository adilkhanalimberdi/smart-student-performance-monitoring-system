import React from 'react';
import { CircleAlert, CircleCheck, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { RiskDriver, RiskLevel, RiskLevels } from '../types';
import { cn } from '../utils/cn';
import { EquationSkeleton, Kicker, RiskEquation, RiskScale } from './ledger';
import { Skeleton } from './skeleton';

// Class names are written out whole so Tailwind finds them
const TONES: Record<RiskLevel | 'unknown', { frame: string; bar: string; icon: LucideIcon; title: string }> = {
  low: { frame: 'border-risk-low/35', bar: 'bg-risk-low/10 border-risk-low/25 text-risk-low', icon: CircleCheck, title: 'Low risk' },
  medium: { frame: 'border-risk-medium/40', bar: 'bg-risk-medium/10 border-risk-medium/25 text-risk-medium', icon: TriangleAlert, title: 'Medium risk' },
  high: { frame: 'border-risk-high/40', bar: 'bg-risk-high/10 border-risk-high/25 text-risk-high', icon: OctagonAlert, title: 'High risk' },
  unknown: { frame: 'border-line', bar: 'bg-soft border-line text-fg-2', icon: CircleAlert, title: 'Risk not calculated yet' },
};

/**
 * The risk answer as one block of its own, like a status message: a strip in the level's colour with its icon and name,
 * the sentence, then how the score is made and what to do. `level` null: the risk is not known yet.
 */
export function RiskSummary({ level, headline, headingAs = 'h1', asOf, score, drivers = [], levels, actions, children, className }: {
  level: RiskLevel | null;
  headline: React.ReactNode;
  headingAs?: 'h1' | 'h2';
  /** "Based on data from …", shown in the strip when the data is not fresh. */
  asOf?: React.ReactNode;
  score?: number;
  drivers?: RiskDriver[];
  levels?: RiskLevels | null;
  actions?: React.ReactNode;
  /** Text under the headline when there is no score to break down. */
  children?: React.ReactNode;
  className?: string;
}) {
  const headingId = React.useId();
  const tone = TONES[level ?? 'unknown'];
  const Icon = tone.icon;
  const Heading = headingAs;
  const hasScore = level != null && score != null;
  return (
    // The panel colour also rings the scale's dot, so the dot sits on the card and not on the page
    <section aria-labelledby={headingId} className={cn('rounded-[6px] border bg-panel [--surface:var(--panel)] overflow-hidden', tone.frame, className)}>
      <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-5 sm:px-7 py-2.5 border-b text-sm', tone.bar)}>
        <span className="inline-flex items-center gap-2 font-semibold"><Icon size={16} aria-hidden />{tone.title}</span>
        {asOf && <span className="sm:ml-auto text-[13px] text-fg-2">{asOf}</span>}
      </div>
      <div className="px-5 sm:px-7 pt-6 pb-7">
        <Heading id={headingId} data-tour="risk-answer" className="m-0 font-display font-medium text-[22px] sm:text-[30px] leading-[1.2] tracking-[-0.01em] max-w-[880px] text-balance">
          {headline}
        </Heading>
        {children}
        {hasScore && (
          <div data-tour="risk-equation" className="mt-6 pt-5 border-t border-line">
            {drivers.length > 0 && (
              <>
                <Kicker className="mb-3">How the score is made</Kicker>
                <RiskEquation drivers={drivers} score={score} level={level} isLevelShown={false} />
              </>
            )}
            <RiskScale score={score} levels={levels} className={drivers.length > 0 ? 'mt-6' : undefined} />
          </div>
        )}
        {actions && <div className="flex flex-wrap gap-2.5 mt-7">{actions}</div>}
      </div>
    </section>
  );
}

/** Placeholder of RiskSummary, the same box: strip, two lines of headline, the equation and the scale. */
export function RiskSummarySkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('rounded-[6px] border border-line bg-panel overflow-hidden', className)}>
      <div className="px-5 sm:px-7 py-3 border-b border-line bg-soft"><Skeleton className="h-4 w-28" /></div>
      <div className="px-5 sm:px-7 pt-6 pb-7">
        <Skeleton className="h-8 w-full max-w-[760px] mb-3" />
        <Skeleton className="h-8 w-3/5" />
        <div className="mt-6 pt-5 border-t border-line"><EquationSkeleton /></div>
      </div>
    </div>
  );
}
