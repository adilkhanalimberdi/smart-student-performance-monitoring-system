import { RefreshCw, Link2Off } from 'lucide-react';
import type { SduStatus } from '../types';
import { authService } from '../service/authService';
import { Btn } from './ui';
import { cn } from '../utils/cn';
import { fmtDateTime } from '../utils/format';

/** When SDU finished reading the shown data; null means nothing was synced yet. */
export function FetchedAt({ value, className }: { value: string | null | undefined; className?: string }) {
  return (
    <span className={cn('text-[11px] text-fg-subtle', className)}>
      {value ? `Updated from SDU ${fmtDateTime(value)}` : 'Not synced from SDU yet'}
    </span>
  );
}

export function LoadingBox({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">{label}</div>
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
  if (!status || status.connected) {
    return null;
  }

  const message = !status.status
    ? 'Your account is not connected to SDU yet. Sign in with SDU to load your data.'
    : status.status === 'REVOKED'
    ? 'You disconnected SDU. Your data is no longer updated.'
    : status.status === 'RECONNECT_REQUIRED'
      ? 'SDU asks you to log in to the portal again before your data can be updated.'
      : 'Your SDU access has expired. Sign in with SDU again to keep your data up to date.';

  return (
    <div className="flex items-center justify-between gap-3 p-3 mb-5 border border-risk-high/40 bg-risk-high/5 rounded-[3px]">
      <div className="flex items-center gap-2 text-xs text-fg">
        <Link2Off size={14} className="text-risk-high shrink-0" />
        {message}
      </div>
      <Btn variant="primary" size="sm" onClick={() => window.location.assign(authService.sduAuthorizeUrl())}>
        Reconnect SDU
      </Btn>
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
