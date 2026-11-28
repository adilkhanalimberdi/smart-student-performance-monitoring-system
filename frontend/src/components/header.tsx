import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import type { AcademicAlert, Role, SduStatus } from '../types';
import { dataChipText } from '../utils/dataChip';
import { alertService } from '../service/alertService';
import { studentService } from '../service/studentService';
import { advisorService } from '../service/advisorService';
import { advisorStudentUrl, paths } from '../routes';
import { cn } from '../utils/cn';
import { fmtDateTime, fmtRelative } from '../utils/format';
import { Skeleton } from './skeleton';

const BELL_ITEMS = 8;
/** Students only: how fresh the data from SDU is, one tap from fixing it in Settings. Refreshed on page change. */
export function DataChip({ pathname }: { pathname: string }) {
  const [status, setStatus] = useState<SduStatus | null>(null);

  useEffect(() => {
    let isCancelled = false;
    studentService.getSduStatus()
      .then(next => { if (!isCancelled) setStatus(next); })
      .catch(err => console.warn('SDU status for the header failed', err));
    return () => { isCancelled = true; };
  }, [pathname]);

  const chip = dataChipText(status);
  if (!chip) return null;
  return (
    <Link
      to={paths.settings}
      title={chip.title}
      className={cn(
        chip.needsAction ? 'inline-flex' : 'hidden sm:inline-flex',
        'items-center gap-1.5 px-2 py-0.5 rounded-[3px] border text-[11px] no-underline whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-accent',
        chip.needsAction
          ? 'border-risk-medium/50 text-risk-medium bg-risk-medium/10 hover:bg-risk-medium/15'
          : 'border-border text-fg-muted hover:text-fg hover:bg-surface-muted'
      )}
    >
      <span aria-hidden className={cn('w-1.5 h-1.5 rounded-full', chip.needsAction ? 'bg-risk-medium' : 'bg-risk-low')} />
      {chip.text}
    </Link>
  );
}

function severityStripe(severity: string): string {
  if (severity === 'CRITICAL') return 'border-l-risk-high';
  if (severity === 'WARNING') return 'border-l-risk-medium';
  return 'border-l-border';
}

/** The bell: unread count, the latest alerts in a dropdown, Mark all read and the full inbox. */
export function NotificationBell({ role, unread }: { role: Exclude<Role, 'admin'>; unread: number }) {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [alerts, setAlerts] = useState<AcademicAlert[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    let isCancelled = false;
    const load = role === 'advisor' ? advisorService.getAlerts : studentService.getAlerts;
    load({ size: BELL_ITEMS })
      .then(page => { if (!isCancelled) { setAlerts(page.content); setLoadError(null); } })
      .catch(err => { if (!isCancelled) setLoadError(err instanceof Error ? err.message : 'Could not load notifications'); });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setIsOpen(false); buttonRef.current?.focus(); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => { isCancelled = true; window.removeEventListener('keydown', closeOnEscape); };
  }, [isOpen, role]);

  const open = (alert: AcademicAlert) => {
    setIsOpen(false);
    if (!alert.isRead) alertService.markRead(alert.id).catch(err => console.warn('Marking an alert read failed', err));
    navigate(role === 'advisor' && alert.relatedStudentId ? advisorStudentUrl(alert.relatedStudentId) : paths.notifications);
  };

  const markAll = async () => {
    try {
      await alertService.markAllRead();
      setAlerts(list => list?.map(alert => ({ ...alert, isRead: true })) ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not mark the alerts as read');
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(value => !value)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative bg-transparent border border-border rounded-[3px] text-fg-muted cursor-pointer p-1 flex items-center hover:text-fg hover:bg-surface-muted transition-colors focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Bell size={14} aria-hidden />
        {unread > 0 && (
          <span aria-hidden className="absolute -top-1.5 -right-1.5 min-w-[16px] px-1 rounded-full bg-risk-high text-white text-[9px] font-semibold leading-4 text-center">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-[150]" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-[200] w-[min(340px,calc(100vw-24px))] bg-surface border border-border rounded-[3px] shadow-md">
            <div className="flex items-center justify-between px-3 py-2 border-b border-border">
              <span className="text-xs font-semibold text-fg">Notifications</span>
              {unread > 0 && (
                <button type="button" onClick={markAll} className="bg-transparent border-0 p-0 text-[11px] text-accent cursor-pointer font-inherit hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              {loadError ? (
                <p className="m-0 px-3 py-4 text-xs text-risk-high">{loadError}</p>
              ) : alerts === null ? (
                <div className="flex flex-col gap-2 p-3"><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /><Skeleton className="h-9 w-full" /></div>
              ) : alerts.length === 0 ? (
                <p className="m-0 px-3 py-4 text-xs text-fg-muted">Nothing here yet. Changes in risk and absence limits appear here.</p>
              ) : (
                <ul className="m-0 p-0 list-none">
                  {alerts.map(alert => (
                    <li key={alert.id}>
                      <button
                        type="button"
                        onClick={() => open(alert)}
                        className={cn(
                          'w-full text-left px-3 py-2 border-0 border-l-2 border-b border-b-border bg-transparent cursor-pointer font-inherit hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                          severityStripe(alert.severity)
                        )}
                      >
                        <span className={cn('block text-xs text-fg truncate', !alert.isRead && 'font-semibold')}>{alert.title}</span>
                        <span className="block text-[11px] text-fg-muted truncate">{alert.message}</span>
                        <span className="block text-[10px] text-fg-subtle mt-0.5" title={fmtDateTime(alert.createdAt)}>{fmtRelative(alert.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Link
              to={paths.notifications}
              onClick={() => setIsOpen(false)}
              className="block px-3 py-2 text-center text-xs text-accent no-underline hover:bg-surface-muted"
            >
              All notifications
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
