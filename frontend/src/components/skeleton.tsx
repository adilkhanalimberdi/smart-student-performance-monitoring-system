import { cn } from '../utils/cn';

/** One shimmering placeholder block; size it with classes. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('skeleton h-3', className)} />;
}

// Varied widths so placeholder rows do not look like a barcode
const CELL_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-1/3', 'w-5/6', 'w-2/5'];

/** Placeholder for a table: real headers when known, shimmering rows below them. */
export function TableSkeleton({ headers, columns, rows = 5, label = 'Loading...' }: {
  headers?: string[];
  columns?: number;
  rows?: number;
  label?: string;
}) {
  const count = headers?.length ?? columns ?? 5;
  return (
    <div role="status" aria-live="polite" className="overflow-x-auto">
      <span className="sr-only">{label}</span>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {Array.from({ length: count }, (_, i) => (
              <th key={i} className="px-3 py-2 text-left text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border whitespace-nowrap bg-surface">
                {headers ? headers[i] : <Skeleton className="h-2.5 w-14" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r} className="border-b border-border border-l-[3px] border-l-transparent">
              {Array.from({ length: count }, (_, c) => (
                <td key={c} className="px-3 py-3">
                  <Skeleton className={cn(c === 0 ? 'w-40 max-w-full' : CELL_WIDTHS[(r + c) % CELL_WIDTHS.length], c > 0 && 'max-w-16')} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Placeholder for the three-column stat strip (risk, GPA, credits). */
export function StatsSkeleton({ labels }: { labels: string[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-border rounded-[3px] mb-6 bg-surface" aria-hidden>
      {labels.map((label, i) => (
        <div key={label} className={cn('p-5 sm:px-6', i < labels.length - 1 && 'border-b sm:border-b-0 sm:border-r border-border')}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3">{label}</div>
          <Skeleton className="h-7 w-20 mb-2.5" />
          <Skeleton className="h-2.5 w-36 max-w-full" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder list of cards, e.g. alerts. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="border border-border rounded-[3px] bg-surface divide-y divide-border" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="px-4 py-3.5">
          <Skeleton className={cn('h-3 mb-2', i % 2 ? 'w-1/3' : 'w-1/2')} />
          <Skeleton className={cn('h-2.5', i % 2 ? 'w-2/3' : 'w-3/4')} />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a whole page: header, stat strip and a table. */
export function PageSkeleton({ label = 'Loading...', stats = true }: { label?: string; stats?: boolean }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="mb-6">
        <Skeleton className="h-5 w-44 mb-2" />
        <Skeleton className="h-3 w-72 max-w-full" />
      </div>
      {stats && <StatsSkeleton labels={[' ', ' ', ' ']} />}
      <div className="border border-border rounded-[3px] bg-surface">
        <TableSkeleton columns={5} rows={6} label={label} />
      </div>
    </div>
  );
}
