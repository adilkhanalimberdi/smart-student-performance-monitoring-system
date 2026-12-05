import { Fragment, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { Btn, EmptyState, ErrorBox, ListSkeleton, Pagination, RiskShape, Skeleton, TopLine } from '../components';
import type { AcademicAlert, AlertQuery, Page } from '../types';
import { alertService, studentService } from '../service';
import { ALERTS_CHANGED } from '../service/alertService';
import { useListParams, useLoad, usePageInRange } from '../utils';
import { cn } from '../utils/cn';
import { dayHeading, fmtDateTime, fmtRelative, fmtTime } from '../utils/format';

/** How urgent an alert is, as the shape and word of the matching risk level; nothing for plain information. */
function Severity({ severity }: { severity: string }) {
  if (severity !== 'CRITICAL' && severity !== 'WARNING') return null;
  const isCritical = severity === 'CRITICAL';
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold', isCritical ? 'text-risk-high' : 'text-risk-medium')}>
      <RiskShape level={isCritical ? 'high' : 'medium'} />{isCritical ? 'Critical' : 'Warning'}
    </span>
  );
}

/**
 * Alerts newest first. Opening one marks it read; for an advisor it also opens the student. The inbox shows a heading per
 * day ("Today", "Yesterday", "19 Nov"). `isReadOnly`: someone else's alerts, shown but not opened (a student's, to the advisor).
 */
export function AlertList({ alerts, onOpenStudent, isGroupedByDay = false, isReadOnly = false }: {
  alerts: AcademicAlert[];
  onOpenStudent?: (id: string) => void;
  isGroupedByDay?: boolean;
  isReadOnly?: boolean;
}) {
  const [readNow, setReadNow] = useState<Set<string>>(() => new Set());
  if (alerts.length === 0) {
    return <EmptyState title="No alerts" description="You will be notified here when something needs your attention." />;
  }
  const open = (alert: AcademicAlert) => {
    if (!alert.isRead && !readNow.has(alert.id)) {
      setReadNow(prev => new Set(prev).add(alert.id));
      alertService.markRead(alert.id).catch(err => console.warn('Marking an alert read failed; it shows as unread next time', err));
    }
    if (onOpenStudent && alert.relatedStudentId) onOpenStudent(alert.relatedStudentId);
  };
  return (
    <div className="border-t border-line fade-in">
      {alerts.map((alert, index) => {
        const toStudent = onOpenStudent && alert.relatedStudentId;
        const isUnread = !isReadOnly && !alert.isRead && !readNow.has(alert.id);
        const rowClass = 'grid grid-cols-[52px_1fr_auto] sm:grid-cols-[72px_1fr_auto] gap-3 py-4 border-b border-line';
        const day = dayHeading(alert.createdAt);
        const isNewDay = isGroupedByDay && (index === 0 || dayHeading(alerts[index - 1].createdAt) !== day);
        return (
          <Fragment key={alert.id}>
            {isNewDay && <h2 className="m-0 mt-8 first:mt-5 pb-2 border-b-2 border-rule font-display font-semibold text-lg">{day}</h2>}
            <div
              role={isReadOnly ? undefined : 'button'}
              tabIndex={isReadOnly ? undefined : 0}
              onClick={isReadOnly ? undefined : () => open(alert)}
              onKeyDown={isReadOnly ? undefined : e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(alert); } }}
              className={cn(rowClass, !isReadOnly && 'cursor-pointer hover:bg-soft')}
            >
              <span className="font-mono text-xs text-fg-3 pt-[3px]" title={fmtDateTime(alert.createdAt)}>
                {isGroupedByDay ? fmtTime(alert.createdAt) : fmtRelative(alert.createdAt)}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  {isUnread && <span className="w-2 h-2 rounded-full bg-accent shrink-0" role="img" aria-label="Unread" />}
                  <span className={cn('text-fg', isUnread ? 'font-semibold' : 'font-medium')}>{alert.title}</span>
                  <Severity severity={alert.severity} />
                </span>
                <span className="block mt-1 text-sm text-fg-2">{alert.message}</span>
              </span>
              {toStudent ? <ChevronRight size={16} className="text-fg-3 mt-1" aria-hidden /> : <span />}
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}

/** Shown while any alert is unread, on whichever page: the count is over all alerts, not the visible ones. */
export function MarkAllReadButton({ unread, onDone }: { unread: number; onDone: () => void }) {
  const [isSaving, setIsSaving] = useState(false);
  if (unread === 0) return null;
  const markAll = async () => {
    setIsSaving(true);
    try {
      await alertService.markAllRead();
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not mark the alerts as read');
    } finally {
      setIsSaving(false);
    }
  };
  return <Btn variant="secondary" size="sm" onClick={markAll} disabled={isSaving}>Mark all as read</Btn>;
}

const FILTERS = [['all', 'All'], ['unread', 'Unread']] as const;

/** A user's alerts, newest first, with an unread filter and pages (US17); shared by students and advisors. */
export function AlertInbox({ description, load, onOpenStudent }: {
  description: string;
  load: (query: AlertQuery) => Promise<Page<AcademicAlert>>;
  onOpenStudent?: (id: string) => void;
}) {
  const params = useListParams();
  const isUnreadOnly = params.get('isRead') === 'false';
  const alerts = useLoad(() => load({ isRead: isUnreadOnly ? false : undefined, page: params.page }), [isUnreadOnly, params.page]);
  const unread = useLoad(() => alertService.unreadCount(), [alerts.data]);
  const reloadUnread = unread.reload;
  // Opening an alert marks it read without reloading the list; the count in the heading follows
  useEffect(() => {
    window.addEventListener(ALERTS_CHANGED, reloadUnread);
    return () => window.removeEventListener(ALERTS_CHANGED, reloadUnread);
  }, [reloadUnread]);
  usePageInRange(alerts.data?.page, params.setPage);
  const content = alerts.data?.content;
  const unreadCount = unread.data ?? 0;

  let body;
  if (alerts.loading && !alerts.data) body = <div className="mt-5"><ListSkeleton rows={4} /></div>;
  else if (alerts.error) body = <ErrorBox message={alerts.error} onRetry={alerts.reload} />;
  else if (isUnreadOnly && content?.length === 0) body = <EmptyState title="No unread alerts" description="You have read everything." />;
  else body = (
    <>
      <AlertList alerts={content || []} onOpenStudent={onOpenStudent} isGroupedByDay />
      {alerts.data && <Pagination page={alerts.data.page} onPage={params.setPage} noun="alerts" />}
    </>
  );

  return (
    <div>
      <TopLine>Notifications</TopLine>
      {unread.loading && !unread.data && !unread.error
        ? <Skeleton className="h-11 w-72 max-w-full mb-3" />
        : (
          <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em]">
            {unread.error ? 'Notifications' : unreadCount === 0 ? 'Everything is read.' : <><span className="text-accent">{unreadCount}</span> unread.</>}
          </h1>
        )}
      <p className="m-0 mt-3 text-[17px] text-fg-2 max-w-[640px]">{description}</p>

      <div className="flex flex-wrap items-center justify-between gap-4 mt-10">
        <div className="flex gap-6" role="group" aria-label="Which alerts">
          {FILTERS.map(([value, label]) => {
            const isActive = (value === 'unread') === isUnreadOnly;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={isActive}
                onClick={() => params.set('isRead', value === 'unread' ? 'false' : null)}
                className={cn(
                  'pb-1.5 border-0 border-b-2 bg-transparent text-[15px] cursor-pointer font-inherit',
                  isActive ? 'border-accent text-fg font-semibold' : 'border-transparent text-fg-2 hover:text-fg'
                )}
              >
                {label}{value === 'unread' && unreadCount > 0 && <span className="ml-1.5 font-mono text-xs text-fg-3">{unreadCount}</span>}
              </button>
            );
          })}
        </div>
        <MarkAllReadButton unread={unreadCount} onDone={alerts.reload} />
      </div>
      {body}
    </div>
  );
}

export function StudentAlerts() {
  return (
    <AlertInbox
      description="Changes in your risk level, absence limits and reminders about your SDU connection."
      load={studentService.getAlerts}
    />
  );
}
