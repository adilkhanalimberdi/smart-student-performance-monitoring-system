import { cn } from '../utils/cn';
import { fmtPercent } from '../utils/format';

/**
 * Absences against the limit: the bar fills up to the critical limit, with a tick where the warning starts.
 * Shared by Home, Courses and the course page.
 */
export function LimitBar({ value, warn, crit, className }: { value: number; warn: number; crit: number; className?: string }) {
  const width = crit > 0 ? Math.min(100, Math.max(0, (value / crit) * 100)) : 0;
  const color = value >= crit ? 'bg-risk-high' : value >= warn ? 'bg-risk-medium' : 'bg-risk-low';
  return (
    <div
      role="img"
      aria-label={`${fmtPercent(value)} of classes missed, the limit is ${fmtPercent(crit)}`}
      className={cn('relative h-1.5 rounded-full bg-border overflow-hidden', className)}
    >
      <div className={cn('h-full rounded-full', color)} style={{ width: `${width}%` }} />
      {crit > 0 && warn < crit && (
        <div aria-hidden className="absolute top-0 bottom-0 w-px bg-fg-muted/70" style={{ left: `${(warn / crit) * 100}%` }} />
      )}
    </div>
  );
}
