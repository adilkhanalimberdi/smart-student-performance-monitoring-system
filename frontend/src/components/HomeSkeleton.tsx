import { Skeleton, TableSkeleton } from './skeleton';
import { RiskSummarySkeleton } from './RiskSummary';

/** Placeholder of the student's Home, shaped like it: top line, the risk box, figures and this term. */
export function HomeSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading your home page...</span>
      <div className="pb-3.5 mb-7 border-b-2 border-line"><Skeleton className="h-3 w-64 max-w-full" /></div>
      <RiskSummarySkeleton />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-14 pt-5 border-t-2 border-line">
        <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
      </div>
      <Skeleton className="h-6 w-40 mt-14 mb-4" />
      <TableSkeleton headers={['Course', 'Grade', 'Absences', 'Credits', 'Course risk']} rows={4} />
    </div>
  );
}
