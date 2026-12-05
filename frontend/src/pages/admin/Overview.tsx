import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { Btn, CountUp, ErrorBox, Kicker, Section, Skeleton, TableSkeleton, TopLine } from '../../components';
import type { AdminOverviewStats, AdminStudent, AdminStudentQuery } from '../../types';
import { adminService } from '../../service';
import { useLoad, fmtDateTime, syncFailureText } from '../../utils';
import { fmtRelative } from '../../utils/format';
import { cn } from '../../utils/cn';
import { paths } from '../../routes';

const ATTENTION_ROWS = 10;

/** A count with what it counts; opens the Students list filtered to it when there is one. */
function Count({ label, value, of, to }: { label: string; value: number; of?: number; to?: string }) {
  const body = (
    <>
      <Kicker>{label}</Kicker>
      <div className="mt-2 font-display font-medium text-[34px] sm:text-[40px] leading-[1.1] tracking-[-0.03em] tabular-nums text-fg">
        <CountUp text={String(value)} />{of != null && <span className="ml-1.5 text-lg font-normal tracking-normal text-fg-2">of {of}</span>}
      </div>
    </>
  );
  return (
    <div className="py-4 pr-4 border-b border-line">
      {to ? <Link to={to} className="block no-underline rounded-[2px] hover:[&_div:last-child]:underline">{body}</Link> : body}
    </div>
  );
}

/** The eight counts in order; the skeleton draws the same labels, so nothing changes size when the numbers arrive. */
const COUNTS: { label: string; valueOf: (stats: AdminOverviewStats) => number; ofTotal?: (stats: AdminOverviewStats) => number; to?: string }[] = [
  { label: 'Connected to SDU', valueOf: stats => stats.sduConnectedCount, to: `${paths.students}?sduStatus=CONNECTED` },
  // No link: the count holds two SDU states and the Students filter takes one
  { label: 'Need to sign in again', valueOf: stats => stats.sduReconnectNeededCount },
  { label: 'Last sync failed', valueOf: stats => stats.syncFailedCount },
  { label: 'Access ends in 7 days', valueOf: stats => stats.sduExpiringSoonCount },
  { label: 'High risk', valueOf: stats => stats.highRiskStudentsCount },
  { label: 'Medium risk', valueOf: stats => stats.mediumRiskStudentsCount },
  { label: 'Without an advisor', valueOf: stats => stats.unassignedStudentsCount, to: `${paths.students}?hasAdvisor=false` },
  { label: 'Active accounts', valueOf: stats => stats.activeAccountsCount, ofTotal: stats => stats.totalAccountsCount, to: paths.staff },
];

function CountGrid({ stats }: { stats: AdminOverviewStats }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 border-t-2 border-rule mt-12">
      {COUNTS.map(count => <Count key={count.label} label={count.label} value={count.valueOf(stats)} of={count.ofTotal?.(stats)} to={count.to} />)}
    </div>
  );
}

/** The answer of the page: how many students the system reaches, then only what needs the admin. */
function OverviewAnswer({ stats }: { stats: AdminOverviewStats }) {
  // Students who never connected or were disconnected; those who must sign in again are named on their own
  const notConnectedCount = stats.studentCount - stats.sduConnectedCount - stats.sduReconnectNeededCount;
  const facts = [
    stats.sduReconnectNeededCount > 0 ? `${stats.sduReconnectNeededCount} need to sign in with SDU again` : null,
    notConnectedCount > 0 ? `${notConnectedCount} not connected` : null,
    stats.syncFailedCount > 0 ? `${stats.syncFailedCount} with a failed last sync` : null,
    stats.unassignedStudentsCount > 0 ? `${stats.unassignedStudentsCount} without an advisor` : null,
  ].filter(Boolean);
  return (
    <>
      <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] max-w-[900px] text-balance">
        {stats.studentCount === 0
          ? 'No student has signed in with SDU yet.'
          : <><span className="text-accent">{stats.sduConnectedCount}</span> of {stats.studentCount} students are connected to SDU.</>}
      </h1>
      <p className="m-0 mt-3 text-[17px] text-fg-2 max-w-[760px]">
        {facts.length > 0 ? `${facts.join(' · ')}.` : 'Every connection works and every student has an advisor.'}
      </p>
    </>
  );
}

/** The same boxes as the loaded page, real labels and placeholders as tall as the text, so nothing below moves. */
function OverviewSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading the overview...</span>
      <div className="h-[32px] sm:h-[46px] flex items-center"><Skeleton className="h-[26px] sm:h-[38px] w-[560px] max-w-full" /></div>
      <div className="mt-3 h-[26px] flex items-center"><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 border-t-2 border-rule mt-12">
        {COUNTS.map(({ label }) => (
          <div key={label} className="py-4 pr-4 border-b border-line">
            <Kicker>{label}</Kicker>
            <div className="mt-2 h-[37px] sm:h-[44px] flex items-center"><Skeleton className="h-[28px] sm:h-[34px] w-12" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A short list of students who need the admin, each with Sync now (US20). */
function AttentionList({ title, emptyText, query, describe }: {
  title: string;
  emptyText: string;
  query: AdminStudentQuery;
  describe: (student: AdminStudent) => string;
}) {
  const students = useLoad(() => adminService.getStudents({ ...query, size: ATTENTION_ROWS }), [JSON.stringify(query)]);
  const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());

  const sync = async (student: AdminStudent) => {
    setSyncingIds(ids => new Set(ids).add(student.id));
    try {
      await adminService.syncStudent(student.id);
      toast.success(`Sync started for ${student.fullName}`);
      students.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start sync');
    } finally {
      setSyncingIds(ids => { const next = new Set(ids); next.delete(student.id); return next; });
    }
  };

  const total = students.data?.page.totalElements ?? 0;
  const rows = students.data?.content ?? [];
  let body;
  if (students.loading && !students.data) body = <TableSkeleton headers={['Student', 'Why', '']} rows={3} label={`Loading ${title.toLowerCase()}...`} />;
  else if (students.error) body = <ErrorBox message={students.error} onRetry={students.reload} />;
  else if (rows.length === 0) body = <p className="m-0 py-4 border-b border-line text-fg-2">{emptyText}</p>;
  else body = (
    <ul className="m-0 p-0 list-none fade-in">
      {rows.map(student => {
        const isSyncing = student.syncing || syncingIds.has(student.id);
        const canSync = student.sduStatus === 'CONNECTED';
        return (
          <li key={student.id} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-x-6 gap-y-2 py-4 border-b border-line">
            <span className="min-w-0">
              <Link to={`${paths.students}?search=${encodeURIComponent(student.sduStudentId || student.fullName)}`} className="font-semibold text-fg no-underline hover:underline rounded-[2px]">
                {student.fullName}
              </Link>
              <span className="block text-[13px] text-fg-2">
                {student.sduStudentId && <span className="font-mono text-xs">{student.sduStudentId}</span>}
                {student.sduStudentId && student.advisorName && ' · '}{student.advisorName}
              </span>
            </span>
            <span className="text-sm text-fg-2">{describe(student)}</span>
            <Btn variant="secondary" size="sm" className="justify-self-start" onClick={() => sync(student)} disabled={isSyncing || !canSync}
              title={canSync ? 'Sync now' : 'The student must sign in with SDU again'}>
              <RefreshCw size={14} aria-hidden className={cn(isSyncing && 'animate-spin motion-reduce:animate-none')} />
              {isSyncing ? 'Syncing' : 'Sync now'}
            </Btn>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Section
      title={title}
      aside={students.data ? (total > ATTENTION_ROWS ? <>{ATTENTION_ROWS} of {total} · <Link to={paths.students} className="text-accent no-underline hover:underline">All students →</Link></> : total || null) : null}
    >
      {body}
    </Section>
  );
}

/** Admin Overview (UX_REDESIGN §3.8): the answer, the counts, then who needs attention, with Sync now. */
export function AdminOverview() {
  const { data: stats, error, loading, reload } = useLoad<AdminOverviewStats>(() => adminService.getOverviewStats());

  return (
    <div>
      <TopLine
        status={(
          <button type="button" onClick={reload} disabled={loading} className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-[13px] text-fg-2 cursor-pointer font-inherit hover:text-fg disabled:opacity-60 rounded-[2px]">
            <RefreshCw size={13} aria-hidden className={cn(loading && 'animate-spin motion-reduce:animate-none')} /> Refresh
          </button>
        )}
      >
        Overview
      </TopLine>

      {loading && !stats ? <OverviewSkeleton /> : error && !stats ? <ErrorBox message={error} onRetry={reload} /> : stats && (
        <>
          <OverviewAnswer stats={stats} />
          <CountGrid stats={stats} />
        </>
      )}

      <AttentionList
        title="Access ends within 7 days"
        emptyText="No student's SDU access ends in the next 7 days."
        query={{ isExpiringSoon: true, sort: 'name' }}
        describe={student => `Access ends ${fmtDateTime(student.sduExpiresAt)}; the student should sign in with SDU again.`}
      />
      <AttentionList
        title="Last sync failed"
        emptyText="Every student's last sync worked."
        query={{ hasFailedSync: true, sort: 'name' }}
        describe={student => `${syncFailureText(student)} · ${fmtRelative(student.lastSyncAt)}`}
      />
    </div>
  );
}
