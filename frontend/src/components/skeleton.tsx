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
              <th key={i} className="py-3 pr-5 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line whitespace-nowrap">
                {headers ? headers[i] : <Skeleton className="h-2.5 w-14" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, r) => (
            <tr key={r} className="border-b border-line">
              {Array.from({ length: count }, (_, c) => (
                <td key={c} className="py-4 pr-5">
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

/** Placeholder list of cards, e.g. alerts. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-line border-b border-line" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="py-4">
          <Skeleton className={cn('h-3 mb-2', i % 2 ? 'w-1/3' : 'w-1/2')} />
          <Skeleton className={cn('h-2.5', i % 2 ? 'w-2/3' : 'w-3/4')} />
        </div>
      ))}
    </div>
  );
}

/** Placeholder for a whole page while its code loads. */
export function PageSkeleton({ label = 'Loading...' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      {/* The shape every Ledger page opens with: the top line, the answer, the line under it, then rows */}
      <div className="pb-3.5 mb-7 border-b-2 border-rule"><Skeleton className="h-3 w-24" /></div>
      <Skeleton className="h-11 w-[520px] max-w-full mb-3" />
      <Skeleton className="h-4 w-[380px] max-w-full mb-12" />
      <TableSkeleton columns={4} rows={6} label={label} />
    </div>
  );
}
