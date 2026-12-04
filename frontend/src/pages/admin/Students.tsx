import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import {
  Btn, Dialog, EmptyState, ErrorBox, Pagination, RiskIndicator, SduSyncSummary, SearchInput, Select, Skeleton,
  TableSkeleton, TopLine,
} from '../../components';
import type { AdminStudent, AdminStudentQuery, AdminUser } from '../../types';
import { adminService } from '../../service';
import { toRiskLevel, useListParams, useLoad, usePageInRange, fmtNum, fmtDateTime, datasetNames, datasetError, sduUsable } from '../../utils';
import { fmtGpa, fmtShortDate } from '../../utils/format';
import { cn } from '../../utils/cn';
import { ToggleActiveButton } from './Staff';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIST_REFRESH_MS = 5000;
const HEADERS = ['Student', 'Risk', 'Advisor', 'SDU', ''];
const HEAD = 'py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line whitespace-nowrap';

const SDU_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Any SDU status' },
  { value: 'CONNECTED', label: 'Connected' },
  { value: 'RECONNECT_REQUIRED', label: 'Reconnect needed' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'REVOKED', label: 'Disconnected' },
  { value: 'NONE', label: 'Never connected' },
];

/** The state of a student's SDU sync in a word, then when data last arrived; only a problem is coloured. */
function SyncState({ student }: { student: AdminStudent }) {
  const label = student.sduStatus === 'EXPIRED' || student.sduStatus === 'RECONNECT_REQUIRED' ? 'Sign-in needed'
    : student.sduStatus === 'REVOKED' ? 'Disconnected'
      : student.sduStatus !== 'CONNECTED' ? 'Never connected' : student.syncing ? 'Syncing'
        : student.lastSyncStatus === 'PARTIAL' ? 'Partly synced' : student.lastSyncStatus === 'FAILED' ? 'Sync failed'
          : student.lastSyncStatus === 'SUCCESS' ? 'Synced' : 'Not synced yet';
  const isProblem = ['Sign-in needed', 'Disconnected', 'Partly synced', 'Sync failed'].includes(label);
  return (
    <div className="text-sm">
      <span className={cn(isProblem ? 'font-medium text-risk-high' : label === 'Synced' ? 'text-fg' : 'text-fg-2')}>{label}</span>
      {student.sduExpiresSoon && (
        <div className="text-[13px] text-risk-medium" title="The student should sign in with SDU again before then, or syncs stop">
          Access ends {fmtShortDate(student.sduExpiresAt)}
        </div>
      )}
      {student.failedDatasets?.length > 0 && (
        <div className="text-[13px] text-fg-2">Failed: {student.failedDatasets.map(d => datasetNames[d]).join(', ')}</div>
      )}
      <div className="text-[13px] text-fg-3">Updated {student.lastSuccessAt ? fmtShortDate(student.lastSuccessAt) : 'never'}</div>
    </div>
  );
}

function Risk({ student }: { student: AdminStudent }) {
  // A zero score before any successful sync is "not calculated", not "low"
  if (student.riskScore == null || (!student.lastSuccessAt && Number(student.riskScore) === 0)) {
    return <span className="text-fg-3" title="Risk has not been calculated from complete data">—</span>;
  }
  return (
    <span className="inline-flex items-baseline gap-2.5 whitespace-nowrap">
      <span className="font-display font-medium text-[22px] leading-none tabular-nums">{fmtNum(student.riskScore, 0)}</span>
      <RiskIndicator level={toRiskLevel(student.riskLevel)} className="text-[13px]" />
    </span>
  );
}

/** Per-dataset sync state of one student, with Sync now; read again while a sync runs. */
function SyncDetailDialog({ student, onClose, onSync, isSubmitting }: {
  student: AdminStudent; onClose: () => void; onSync: () => void; isSubmitting: boolean;
}) {
  const { data, loading, error, reload } = useLoad(() => adminService.getStudentSdu(student.id), [student.id]);
  useEffect(() => {
    const timer = window.setInterval(reload, data?.syncing ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [data?.syncing, reload]);
  const reason = !data ? 'Sync status is unavailable' : !sduUsable(data) ? 'The student must sign in with SDU again'
    : data.syncing || isSubmitting ? 'Sync is already running' : null;

  return (
    <Dialog title="SDU sync" description={student.fullName} onClose={onClose} isWide>
      {loading && !data ? <TableSkeleton headers={['Dataset', 'Last success', 'Last attempt', 'Error']} rows={5} label="Loading sync details..." />
        : error ? <ErrorBox message={error} onRetry={reload} />
          : data && (
            <>
              <SduSyncSummary status={data} />
              {data.datasets?.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse">
                    <thead><tr>{['Dataset', 'Last success', 'Last attempt', 'Error'].map(head => <th key={head} className={HEAD}>{head}</th>)}</tr></thead>
                    <tbody>
                      {data.datasets.map(d => (
                        <tr key={d.name} className="border-b border-line text-sm">
                          <td className="py-3 pr-5 font-medium">{datasetNames[d.name]}</td>
                          <td className="py-3 pr-5 text-fg-2 tabular-nums">{fmtDateTime(d.lastSuccessAt)}</td>
                          <td className="py-3 pr-5 text-fg-2 tabular-nums">{fmtDateTime(d.lastAttemptAt)}</td>
                          <td className={cn('py-3', d.failed ? 'text-risk-high' : 'text-fg-2')}>{d.failed ? datasetError(d.errorCode) : d.lastSuccessAt ? '—' : 'Not synced yet'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="m-0 py-3 text-fg-2">No datasets synced yet.</p>}
            </>
          )}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-5 mt-1 border-t border-line">
        {reason && <span className="text-sm text-fg-2 mr-auto">{reason}</span>}
        <Btn variant="secondary" onClick={onClose}>Close</Btn>
        <Btn variant="primary" disabled={Boolean(reason) || Boolean(error)} onClick={onSync}><RefreshCw size={15} aria-hidden /> Sync now</Btn>
      </div>
    </Dialog>
  );
}

/** The admin's Students (US4, US20): every student, their advisor, SDU state and sync, filters in the URL. */
export function StudentManagement() {
  const params = useListParams();
  const search = params.get('search');
  // An advisor id from the URL is used only when it looks like one, so a hand-edited link cannot break the list
  const advisorId = UUID_PATTERN.test(params.get('advisorId')) ? params.get('advisorId') : '';
  const hasAdvisor = params.get('hasAdvisor') === 'false' ? false : undefined;
  const advisorFilter = hasAdvisor === false ? 'none' : advisorId;
  const sduFilter = params.get('sduStatus');
  const sort = params.get('sort') === 'name' ? 'name' : 'risk';
  const students = useLoad(() => adminService.getStudents({
    search: search || undefined,
    advisorId: advisorId || undefined,
    hasAdvisor,
    sduStatus: (sduFilter || undefined) as AdminStudentQuery['sduStatus'],
    sort,
    page: params.page,
  }), [search, advisorId, hasAdvisor, sduFilter, sort, params.page]);
  usePageInRange(students.data?.page, params.setPage);
  // Deactivated advisors too: their students must still show who they belong to. Every advisor fits in one page.
  const advisors = useLoad(() => adminService.getUsers({ role: 'ADVISOR', size: 100 }));
  const [rows, setRows] = useState<AdminStudent[] | null>(null);
  const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<AdminStudent | null>(null);
  const [detailVersion, setDetailVersion] = useState(0);
  const reloadStudents = students.reload;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') { setRows(null); reloadStudents(); }
    }, LIST_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reloadStudents]);

  const list = rows ?? students.data?.content ?? [];
  const replaceRow = (updated: AdminStudent) => setRows(list.map(s => (s.id === updated.id ? updated : s)));

  async function handleAssign(student: AdminStudent, nextAdvisorId: string) {
    try {
      replaceRow(await adminService.assignAdvisor(student.id, nextAdvisorId || null));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not assign advisor');
    }
  }

  // A sync runs in the background; the row shows "Syncing" and the list refreshes itself afterwards
  async function handleSync(student: AdminStudent) {
    setSyncingIds(ids => new Set(ids).add(student.id));
    try {
      await adminService.syncStudent(student.id);
      setRows(null);
      students.reload();
      setDetailVersion(v => v + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start sync');
    } finally {
      setSyncingIds(ids => { const next = new Set(ids); next.delete(student.id); return next; });
    }
  }

  async function handleToggle(student: AdminStudent) {
    try {
      const updated = await adminService.toggleUserStatus(student.id);
      replaceRow({ ...student, isActive: updated.isActive });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update student status');
    }
  }

  const allAdvisors = advisors.data?.content || [];
  const advisorLabel = (advisor: AdminUser) => advisor.isActive ? advisor.fullName : `${advisor.fullName} (inactive)`;
  // New assignments go to active advisors; a row keeps showing its current advisor even when deactivated
  const assignOptions = (currentAdvisorId: string | null) => [
    { value: '', label: 'Unassigned' },
    ...allAdvisors.filter(a => a.isActive || a.id === currentAdvisorId).map(a => ({ value: a.id, label: advisorLabel(a) })),
  ];
  const advisorFilterOptions = [
    { value: '', label: 'Any advisor' },
    { value: 'none', label: 'Without advisor' },
    ...allAdvisors.map(a => ({ value: a.id, label: advisorLabel(a) })),
  ];
  const setAdvisorFilter = (value: string) => {
    setRows(null);
    params.setMany({ advisorId: value && value !== 'none' ? value : null, hasAdvisor: value === 'none' ? 'false' : null });
  };
  const isFiltering = Boolean(search || advisorFilter || sduFilter);
  const total = students.data?.page.totalElements ?? 0;

  const advisorSelect = (s: AdminStudent) => (
    <Select value={s.advisorId || ''} onChange={v => handleAssign(s, v)} options={assignOptions(s.advisorId)} ariaLabel={`Advisor of ${s.fullName}`} className="min-w-[170px]" />
  );
  const actions = (s: AdminStudent) => {
    const isSyncing = s.syncing || syncingIds.has(s.id);
    return (
      <div className="flex flex-wrap xl:flex-nowrap gap-2">
        <Btn variant="secondary" size="sm" onClick={() => setSelected(s)}>Sync details</Btn>
        <Btn variant="secondary" size="sm" onClick={() => handleSync(s)} disabled={isSyncing || s.sduStatus !== 'CONNECTED'}
          title={s.sduStatus !== 'CONNECTED' ? 'The student must sign in with SDU again' : isSyncing ? 'Sync is already running' : 'Sync now'}>
          <RefreshCw size={14} aria-hidden className={cn(syncingIds.has(s.id) && 'animate-spin motion-reduce:animate-none')} />
          {isSyncing ? 'Syncing' : 'Sync'}
        </Btn>
        <ToggleActiveButton isActive={s.isActive} onClick={() => handleToggle(s)} />
      </div>
    );
  };
  const identity = (s: AdminStudent) => (
    <>
      <div className={cn('font-semibold', !s.isActive && 'text-fg-2')}>{s.fullName}{!s.isActive && <span className="ml-2 text-[13px] font-normal text-fg-3">inactive</span>}</div>
      <div className="text-[13px] text-fg-2">
        {s.sduStudentId && <span className="font-mono text-xs">{s.sduStudentId}</span>}
        {s.sduStudentId && s.program && ' · '}{s.program}
        {s.cumulativeGpa != null && <> · <span className="whitespace-nowrap">GPA {fmtGpa(s.cumulativeGpa)}</span></>}
      </div>
    </>
  );

  let body;
  if (students.loading && !students.data) body = <TableSkeleton headers={HEADERS} rows={6} label="Loading students..." />;
  else if (students.error) body = <ErrorBox message={students.error} onRetry={students.reload} />;
  else if (list.length === 0) {
    body = isFiltering
      ? <EmptyState title="No matching students" description="Try another search or filter." />
      : <EmptyState title="No students yet" description="Students appear here after their first sign-in with SDU." />;
  } else {
    body = (
      <>
        {/* Six columns with a select and three buttons need the full desktop width */}
        <table className="hidden xl:table w-full border-collapse fade-in">
          <thead><tr>{HEADERS.map(head => <th key={head || 'actions'} className={HEAD}>{head || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
          <tbody>
            {list.map(s => (
              <tr key={s.id} className="border-b border-line align-top">
                <td className="py-4 pr-5">{identity(s)}</td>
                <td className="py-4 pr-5"><Risk student={s} /></td>
                <td className="py-3 pr-5">{advisorSelect(s)}</td>
                <td className="py-4 pr-5"><SyncState student={s} /></td>
                <td className="py-3">{actions(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="xl:hidden m-0 p-0 list-none border-t border-line fade-in">
          {list.map(s => (
            <li key={s.id} className="py-4 border-b border-line">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">{identity(s)}</div>
                <span className="shrink-0"><Risk student={s} /></span>
              </div>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-[minmax(0,240px)_1fr] gap-3 sm:items-start">
                {advisorSelect(s)}
                <SyncState student={s} />
              </div>
              <div className="mt-3">{actions(s)}</div>
            </li>
          ))}
        </ul>
        {students.data && <Pagination page={students.data.page} onPage={page => { setRows(null); params.setPage(page); }} noun="students" />}
      </>
    );
  }

  return (
    <div>
      <TopLine>Students</TopLine>
      {!students.data
        ? (students.loading ? <Skeleton className="h-11 w-96 max-w-full" /> : <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em]">Students</h1>)
        : (
          <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em]">
            {isFiltering ? `${total} ${total === 1 ? 'student matches' : 'students match'}.` : `${total} ${total === 1 ? 'student has' : 'students have'} signed in with SDU.`}
          </h1>
        )}
      <p className="m-0 mt-3 text-[17px] text-fg-2">Assign advisors, check SDU connections and start a sync. The list refreshes itself.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_200px_190px_190px] gap-3 mt-10 mb-2">
        <SearchInput
          value={search}
          onChange={value => { setRows(null); params.set('search', value || null); }}
          placeholder="Search name or student ID..."
          label="Search students"
          className="sm:w-full"
        />
        <Select value={advisorFilter} onChange={setAdvisorFilter} options={advisorFilterOptions} ariaLabel="Filter by advisor" />
        <Select value={sduFilter} onChange={v => { setRows(null); params.set('sduStatus', v || null); }} options={SDU_STATUS_FILTERS} ariaLabel="Filter by SDU status" />
        <Select
          value={sort}
          onChange={v => { setRows(null); params.set('sort', v === 'name' ? 'name' : null); }}
          options={[{ value: 'risk', label: 'Highest risk first' }, { value: 'name', label: 'By name' }]}
          ariaLabel="Sort students"
        />
      </div>
      {body}

      {selected && (
        <SyncDetailDialog
          key={`${selected.id}-${detailVersion}`}
          student={selected}
          onClose={() => setSelected(null)}
          onSync={() => handleSync(selected)}
          isSubmitting={syncingIds.has(selected.id)}
        />
      )}
    </div>
  );
}
