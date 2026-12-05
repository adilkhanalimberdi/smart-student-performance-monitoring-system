import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { SduStatus } from '../types';
import { dataChipText } from '../utils/dataChip';
import { studentService } from '../service/studentService';
import { paths } from '../routes';
import { cn } from '../utils/cn';
import { recall, remember } from '../utils/responseCache';
import { SDU_STATUS_KEY } from '../utils/useSduStatus';

/** A status, with an amber dot only when it needs the user; a fine state stays plain text. */
function StatusDot({ needsAction, children, title }: { needsAction?: boolean; children: React.ReactNode; title?: string }) {
  return (
    <span className="inline-flex items-center gap-2" title={title}>
      {needsAction && <span aria-hidden className="w-[7px] h-[7px] rounded-full shrink-0 bg-risk-medium" />}
      {children}
    </span>
  );
}

/**
 * Students only: how fresh the data from SDU is, one click from fixing it in Settings. Re-read on page change; a page that
 * already has the status passes it in.
 */
export function SduState({ status: given }: { status?: SduStatus | null }) {
  const { pathname } = useLocation();
  const [loaded, setLoaded] = useState<SduStatus | null>(() => recall<SduStatus>(SDU_STATUS_KEY));

  useEffect(() => {
    if (given !== undefined) return;
    let isCancelled = false;
    studentService.getSduStatus()
      .then(next => {
        remember(SDU_STATUS_KEY, next);
        if (!isCancelled) setLoaded(next);
      })
      .catch(err => console.warn('SDU status for the top line failed', err));
    return () => { isCancelled = true; };
  }, [pathname, given]);

  const chip = dataChipText(given !== undefined ? given : loaded);
  if (!chip) return null;
  return (
    <Link to={paths.settings} className={cn('no-underline rounded-[2px] hover:underline', chip.needsAction ? 'text-risk-medium font-medium' : 'text-fg-2')}>
      <StatusDot needsAction={chip.needsAction} title={chip.title}>{chip.text}</StatusDot>
    </Link>
  );
}

/** The line above a page: where you are on the left, the state of the data on the right, over a 2 px rule. */
export function TopLine({ children, status, className }: { children?: React.ReactNode; status?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-1 pb-3.5 mb-7 border-b-2 border-rule text-[13px] text-fg-2', className)}>
      <div className="min-w-0">{children}</div>
      {status && <div>{status}</div>}
    </div>
  );
}
