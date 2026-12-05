import { RefreshCw, Link2Off, CloudOff } from 'lucide-react';
import type { SduStatus } from '../types';
import { authService } from '../service/authService';
import { Btn } from './ui';
import { TableSkeleton } from './skeleton';
import { cn } from '../utils/cn';
import { fmtDateTime } from '../utils/format';
import { datasetNames, datasetError, sduUsable, needsSduSignIn } from '../utils/sdu';

/** When SDU finished reading the shown data; null means nothing was synced yet. */
export function FetchedAt({ value, pending, className }: {
  value: string | null | undefined;
  pending?: boolean;
  className?: string;
}) {
  if (pending) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-[13px] text-fg-3', className)}>
        <RefreshCw size={12} className="animate-spin motion-reduce:animate-none" aria-hidden />
        Updating from SDU...
      </span>
    );
  }
  return (
    <span className={cn('text-[13px] text-fg-3', className)}>
      {value ? `Updated from SDU ${fmtDateTime(value)}` : 'Not synced from SDU yet'}
    </span>
  );
}

export function LoadingBox({ label = 'Loading...', headers }: { label?: string; headers?: string[] }) {
  return (
    <TableSkeleton label={label} headers={headers} />
  );
}

/** Shown on top of skeletons while the first sync after sign-in is running. */
export function FirstSyncNotice() {
  return (
    <div role="status" className="flex items-center gap-2.5 px-4 py-3 mb-7 bg-accent-soft rounded-[4px] text-sm text-fg fade-in">
      <RefreshCw size={14} className="text-accent animate-spin motion-reduce:animate-none shrink-0" aria-hidden />
      Loading your data from SDU. It appears here as soon as each part arrives.
    </div>
  );
}

/** SDU did not answer for this data, and there is nothing saved to show instead. */
export function SduUnavailable({ what, onRetry, busy }: { what: string; onRetry?: () => void; busy?: boolean }) {
  return (
    <div className="py-8 border-b border-line fade-in">
      <p className="m-0 flex items-center gap-2 font-medium text-fg"><CloudOff size={16} className="text-fg-3" aria-hidden />Could not load {what} from SDU</p>
      <p className="m-0 mt-1 text-sm text-fg-2 max-w-[560px]">This data could not be updated. See the sync status in Settings for the reason. Saved data is kept.</p>
      {onRetry && (
        <Btn variant="secondary" size="sm" onClick={onRetry} disabled={busy} className="mt-4">
          <RefreshCw size={14} aria-hidden className={cn(busy && 'animate-spin motion-reduce:animate-none')} />
          {busy ? 'Trying...' : 'Try again'}
        </Btn>
      )}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="py-8 border-b border-line">
      <p className="m-0 font-medium text-risk-high">{message}</p>
      {onRetry && (
        <Btn variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Btn>
      )}
    </div>
  );
}

/**
 * Tells a student when their SDU connection needs attention and offers to reconnect.
 */
export function SduConnectionBanner({ status }: { status: SduStatus | null | undefined }) {
  if (!status || !needsSduSignIn(status)) {
    return null;
  }

  const message = sduUsable(status) && status.expiresSoon
    ? `Your SDU access expires on ${fmtDateTime(status.expiresAt)}. Sign in again to keep data updating.`
    : !status.status
    ? 'Your account is not connected to SDU yet. Sign in with SDU to load your data.'
    : status.status === 'REVOKED'
    ? 'You disconnected SDU. Your data is no longer updated.'
    : status.status === 'RECONNECT_REQUIRED'
      ? 'SDU asks you to log in to the portal again before your data can be updated.'
      : 'Your SDU access has expired. Sign in with SDU again to keep your data up to date.';

  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 mb-7 border-l-2 border-risk-medium bg-soft rounded-r-[4px]">
      <div className="flex items-center gap-2.5 text-sm text-fg">
        <Link2Off size={16} className="text-risk-medium shrink-0" aria-hidden />
        {message}
      </div>
      <Btn variant="primary" size="sm" onClick={() => window.location.assign(authService.sduAuthorizeUrl())}>
        Sign in with SDU again
      </Btn>
    </div>
  );
}

export function SduNotReady() {
  return <p role="status" className="m-0 py-8 border-b border-line text-fg-2">Data has not been synced from SDU yet.</p>;
}

/**
 * What went wrong in the last sync, or nothing when all is fine: the time of the last sync is already in the top line, so
 * it is not repeated here.
 */
export function SduSyncSummary({ status }: { status: SduStatus }) {
  const failed = status.datasets?.filter(d => d.failed) || [];
  const failedAttempt = status.lastSyncAt && status.lastSyncStatus && status.lastSyncStatus !== 'SUCCESS'
    && (!status.lastSuccessAt || Date.parse(status.lastSyncAt) > Date.parse(status.lastSuccessAt));
  if (!failedAttempt && failed.length === 0) return null;
  return (
    <div role="status" className="mb-6 space-y-1 text-[13px] text-fg-2">
      {failedAttempt && <p>Last attempt failed at {fmtDateTime(status.lastSyncAt)}</p>}
      {failed.length > 0 && <ul className="m-0 mt-2 pl-4 py-2 border-l-2 border-risk-medium space-y-1 list-none">
        {failed.map(d => <li key={d.name}>{datasetNames[d.name]} {d.lastSuccessAt ? `shown as of ${fmtDateTime(d.lastSuccessAt)}` : 'has not synced yet'} — {datasetError(d.errorCode)}.</li>)}
      </ul>}
    </div>
  );
}

export function RefreshButton({ onClick, busy, label = 'Refresh from SDU', size = 'sm' }: {
  onClick: () => void;
  busy: boolean;
  label?: string;
  /** `md` next to full-size buttons, so the row does not look broken. */
  size?: 'sm' | 'md';
}) {
  return (
    <Btn variant="secondary" size={size} onClick={onClick} disabled={busy}>
      <RefreshCw size={14} aria-hidden className={cn(busy && 'animate-spin motion-reduce:animate-none')} />
      {busy ? 'Refreshing...' : label}
    </Btn>
  );
}
