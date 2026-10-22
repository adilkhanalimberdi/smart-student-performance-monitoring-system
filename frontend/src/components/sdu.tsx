import { RefreshCw, Link2Off, CloudOff } from 'lucide-react';
import type { SduStatus } from '../types';
import { authService } from '../service/authService';
import { Btn } from './ui';
import { TableSkeleton } from './skeleton';
import { cn } from '../utils/cn';
import { fmtDateTime } from '../utils/format';
import { datasetNames, datasetError, sduUsable } from '../utils/sdu';

/** When SDU finished reading the shown data; null means nothing was synced yet. */
export function FetchedAt({ value, pending, className }: {
  value: string | null | undefined;
  pending?: boolean;
  className?: string;
}) {
  if (pending) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 text-[11px] text-fg-subtle', className)}>
        <RefreshCw size={11} className="animate-spin" />
        Updating from SDU...
      </span>
    );
  }
  return (
    <span className={cn('text-[11px] text-fg-subtle', className)}>
      {value ? `Updated from SDU ${fmtDateTime(value)}` : 'Not synced from SDU yet'}
    </span>
  );
}

export function LoadingBox({ label = 'Loading...', headers }: { label?: string; headers?: string[] }) {
  return (
    <div className="border border-border rounded-[3px] bg-surface">
      <TableSkeleton label={label} headers={headers} />
    </div>
  );
}

/** Shown on top of skeletons while the first sync after sign-in is running. */
export function FirstSyncNotice() {
  return (
    <div role="status" className="flex items-center gap-2.5 p-3 mb-5 border border-accent/30 bg-accent/5 rounded-[3px] text-xs text-fg fade-in">
      <RefreshCw size={13} className="text-accent animate-spin shrink-0" />
      Loading your data from SDU. It appears here as soon as each part arrives.
    </div>
  );
}

/** SDU did not answer for this data, and there is nothing saved to show instead. */
export function SduUnavailable({ what, onRetry, busy }: { what: string; onRetry?: () => void; busy?: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center border border-dashed border-border rounded text-fg-muted fade-in">
      <CloudOff size={22} className="mb-3 opacity-60" />
      <div className="font-medium mb-1 text-fg">Could not load {what} from SDU</div>
      <div className="text-xs max-w-sm">This data could not be updated. See the sync status for the reason. Saved data is kept.</div>
      {onRetry && (
        <Btn variant="secondary" size="sm" onClick={onRetry} disabled={busy} className="mt-3">
          <RefreshCw size={13} className={cn(busy && 'animate-spin')} />
          {busy ? 'Trying...' : 'Try Again'}
        </Btn>
      )}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="p-8 text-center text-sm text-risk-high border border-risk-high/30 rounded bg-surface">
      <p>{message}</p>
      {onRetry && (
        <Btn variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          Try Again
        </Btn>
      )}
    </div>
  );
}

/**
 * Tells a student when their SDU connection needs attention and offers to reconnect.
 */
export function SduConnectionBanner({ status }: { status: SduStatus | null | undefined }) {
  if (!status || (sduUsable(status) && !status.expiresSoon)) {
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
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 p-3 mb-5 border border-risk-high/40 bg-risk-high/5 rounded-[3px]">
      <div className="flex items-center gap-2 text-xs text-fg">
        <Link2Off size={14} className="text-risk-high shrink-0" />
        {message}
      </div>
      <Btn variant="primary" size="sm" onClick={() => window.location.assign(authService.sduAuthorizeUrl())}>
        Sign in with SDU again
      </Btn>
    </div>
  );
}

export function SduNotReady() {
  return <div role="status" className="p-8 border border-border rounded text-sm text-fg-muted">Data has not been synced from SDU yet.</div>;
}

export function SduSyncSummary({ status }: { status: SduStatus }) {
  const failed = status.datasets?.filter(d => d.failed) || [];
  const failedAttempt = status.lastSyncAt && status.lastSyncStatus && status.lastSyncStatus !== 'SUCCESS'
    && (!status.lastSuccessAt || Date.parse(status.lastSyncAt) > Date.parse(status.lastSuccessAt));
  return (
    <div role="status" className="mb-4 space-y-1 text-xs text-fg-muted">
      <p>{status.syncing ? 'Syncing from SDU…' : `Last synced: ${status.lastSuccessAt ? fmtDateTime(status.lastSuccessAt) : 'Never'}`}</p>
      {failedAttempt && <p>Last attempt failed at {fmtDateTime(status.lastSyncAt)}</p>}
      {failed.length > 0 && <ul className="p-3 border border-risk-medium/40 rounded-[3px] bg-risk-medium/5 space-y-1">
        {failed.map(d => <li key={d.name}>{datasetNames[d.name]} {d.lastSuccessAt ? `shown as of ${fmtDateTime(d.lastSuccessAt)}` : 'has not synced yet'} — {datasetError(d.errorCode)}.</li>)}
      </ul>}
    </div>
  );
}

export function RefreshButton({ onClick, busy, label = 'Refresh from SDU' }: {
  onClick: () => void;
  busy: boolean;
  label?: string;
}) {
  return (
    <Btn variant="secondary" size="sm" onClick={onClick} disabled={busy}>
      <RefreshCw size={13} className={cn(busy && 'animate-spin')} />
      {busy ? 'Refreshing...' : label}
    </Btn>
  );
}
