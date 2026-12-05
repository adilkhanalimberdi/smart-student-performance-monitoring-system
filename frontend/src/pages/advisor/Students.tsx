import { Link } from 'react-router-dom';
import {
  EmptyState, ErrorBox, LinkRow, Pagination, RiskIndicator, SearchInput, Select, Skeleton, TableSkeleton, TopLine,
} from '../../components';
import type { AdvisorStudent, SduConnectionStatus } from '../../types';
import { advisorService } from '../../service';
import { toRiskLevel, useListParams, useLoad, usePageInRange, FROM_APP } from '../../utils';
import { fmtGpa, fmtNum, fmtShortDate } from '../../utils/format';
import { mainFactorText } from '../../utils/riskText';
import { cn } from '../../utils/cn';
import { advisorStudentUrl } from '../../routes';

const LEVELS = [['', 'All'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']] as const;
const HEADERS = ['Student', 'Risk', 'Main factor', 'Trend', 'GPA', 'Follow-ups', 'Data'];
const HEAD = 'py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line whitespace-nowrap';
const TREND: Record<string, { symbol: string; label: string; className: string }> = {
  RISING: { symbol: '↑', label: 'Rising', className: 'text-risk-high' },
  FALLING: { symbol: '↓', label: 'Falling', className: 'text-risk-low' },
  FLAT: { symbol: '→', label: 'Unchanged', className: 'text-fg-3' },
};

/** The state of a student's SDU connection in a word; only a broken one is coloured. */
export function SduStatusLabel({ status }: { status: SduConnectionStatus | null }) {
  if (status === 'CONNECTED') return <span className="text-[13px] text-fg-2">Connected</span>;
  if (!status) return <span className="text-[13px] text-fg-3">Never connected</span>;
  const label = status === 'REVOKED' ? 'Disconnected' : status === 'EXPIRED' ? 'Expired' : 'Reconnect needed';
  return <span className="text-[13px] font-medium text-risk-high">{label}</span>;
}

function isRiskKnown(student: AdvisorStudent): boolean {
  return student.riskComputedAt != null && student.riskScore != null;
}

function isMainFactorShown(student: AdvisorStudent): boolean {
  return isRiskKnown(student) && student.mainFactor != null;
}

function isConnectionBroken(status: SduConnectionStatus | null): boolean {
  return status != null && status !== 'CONNECTED';
}

function Risk({ student }: { student: AdvisorStudent }) {
  if (!isRiskKnown(student)) return <span className="text-[13px] text-fg-3" title="The risk has not been calculated from SDU data yet">Not calculated</span>;
  return (
    <span className="inline-flex items-baseline gap-2.5 whitespace-nowrap">
      <span className="font-display font-medium text-[22px] leading-none tabular-nums">{fmtNum(student.riskScore, 0)}</span>
      <RiskIndicator level={toRiskLevel(student.riskLevel)} className="text-[13px]" />
    </span>
  );
}

function Trend({ student }: { student: AdvisorStudent }) {
  const trend = student.trend ? TREND[student.trend] : null;
  if (!trend) return <span className="text-fg-3">—</span>;
  return <span className={cn('text-sm whitespace-nowrap', trend.className)}><span aria-hidden>{trend.symbol}</span> {trend.label}</span>;
}

function DataState({ student }: { student: AdvisorStudent }) {
  return (
    <>
      <SduStatusLabel status={student.sduStatus} />
      <div className={cn('text-[13px]', student.isDataStale ? 'text-risk-medium' : 'text-fg-3')}>
        {student.lastSuccessAt ? `${student.isDataStale ? 'May be out of date · ' : ''}${fmtShortDate(student.lastSuccessAt)}` : 'Never updated'}
      </div>
    </>
  );
}

function StudentTable({ students }: { students: AdvisorStudent[] }) {
  // Seven columns need about 940px; narrower screens get the list
  return (
    <table className="hidden xl:table w-full border-collapse fade-in">
      <thead><tr>{HEADERS.map(head => <th key={head} className={HEAD}>{head}</th>)}</tr></thead>
      <tbody>
        {students.map(student => (
          <LinkRow key={student.id} to={advisorStudentUrl(student.id)} className="border-b border-line cursor-pointer hover:bg-soft">
            <td className="py-4 pr-5">
              <Link to={advisorStudentUrl(student.id)} state={FROM_APP} className="font-semibold text-fg no-underline hover:underline rounded-[2px]">{student.fullName}</Link>
              <div className="text-[13px] text-fg-2">
                {student.sduStudentId && <span className="font-mono text-xs">{student.sduStudentId}</span>}
                {student.sduStudentId && student.program && ' · '}{student.program}
              </div>
            </td>
            <td className="py-4 pr-5"><Risk student={student} /></td>
            <td className="py-4 pr-5 text-sm text-fg-2">{isRiskKnown(student) ? mainFactorText(student.mainFactor) : '—'}</td>
            <td className="py-4 pr-5"><Trend student={student} /></td>
            <td className="py-4 pr-5 tabular-nums">{fmtGpa(student.cumulativeGpa)}</td>
            <td className="py-4 pr-5 text-sm">
              {student.openInterventionCount > 0 ? <span className="font-semibold">{student.openInterventionCount} open</span> : <span className="text-fg-3">—</span>}
            </td>
            <td className="py-4"><DataState student={student} /></td>
          </LinkRow>
        ))}
      </tbody>
    </table>
  );
}

function StudentList({ students }: { students: AdvisorStudent[] }) {
  return (
    <ul className="xl:hidden m-0 p-0 list-none border-t border-line fade-in">
      {students.map(student => (
        <li key={student.id} className="border-b border-line">
          <Link to={advisorStudentUrl(student.id)} state={FROM_APP} className="block py-4 no-underline text-fg">
            <div className="flex items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block font-semibold">{student.fullName}</span>
                <span className="block text-[13px] text-fg-2">{[student.sduStudentId, student.program].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0"><Risk student={student} /></span>
            </div>
            <div className="mt-2 text-[13px] text-fg-2">
              {[
                isMainFactorShown(student) ? mainFactorText(student.mainFactor) : null,
                // A GPA main factor already names it
                student.cumulativeGpa != null && !(isMainFactorShown(student) && student.mainFactor?.metric === 'GPA') ? `GPA ${fmtGpa(student.cumulativeGpa)}` : null,
                student.trend ? `${TREND[student.trend].symbol} ${TREND[student.trend].label}` : null,
                student.openInterventionCount > 0 ? `${student.openInterventionCount} open follow-up${student.openInterventionCount === 1 ? '' : 's'}` : null,
              ].filter(Boolean).join(' · ')}
            </div>
            {(student.isDataStale || isConnectionBroken(student.sduStatus)) && (
              <div className="mt-1 text-[13px]">
                {isConnectionBroken(student.sduStatus) && <><SduStatusLabel status={student.sduStatus} />{student.isDataStale && ' · '}</>}
                {student.isDataStale && <span className="text-risk-medium">Data may be out of date</span>}
              </div>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** How many students are assigned, at high and medium risk and with old data, for the headline and the filters. */
function useCaseloadCounts(listVersion: unknown) {
  const count = (query: Parameters<typeof advisorService.getStudents>[0]) =>
    advisorService.getStudents({ ...query, size: 1 }).then(page => page.page.totalElements);
  // Read again with the list, so the headline never disagrees with the rows under it
  return useLoad(() => Promise.all([count({}), count({ level: 'HIGH' }), count({ level: 'MEDIUM' }), count({ isDataStale: true })])
    .then(([total, high, medium, stale]) => ({ total, high, medium, stale })), [listVersion]);
}

function CaseloadAnswer({ counts }: { counts: { total: number; high: number; medium: number; stale: number } | null }) {
  if (!counts) return <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em]">Your students</h1>;
  const { total, high, medium, stale } = counts;
  const facts = [
    medium > 0 ? `${medium} at medium risk` : null,
    stale > 0 ? `${stale} with data that may be out of date` : null,
  ].filter(Boolean);
  return (
    <>
      <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] max-w-[900px] text-balance">
        {total === 0 ? 'No students are assigned to you yet.'
          : high === 0 ? <>None of your {total} {total === 1 ? 'student is' : 'students are'} at high risk.</>
            : <><span className="text-accent">{high}</span> of your {total} {total === 1 ? 'student is' : 'students are'} at high risk.</>}
      </h1>
      {facts.length > 0 && <p className="m-0 mt-3 text-[17px] text-fg-2">{facts.join(' · ')}.</p>}
    </>
  );
}

/** The advisor's caseload (US16): the answer first, then every student, riskiest first, with filters in the URL. */
export function AdvisorDashboard() {
  const params = useListParams();
  const search = params.get('search');
  const levelParam = params.get('level');
  const level = levelParam === 'HIGH' || levelParam === 'MEDIUM' || levelParam === 'LOW' ? levelParam : '';
  const isDataStale = params.get('isDataStale') === 'true';
  const sort = params.get('sort') === 'name' ? 'name' : 'risk';
  const { data, error, loading, reload } = useLoad(
    () => advisorService.getStudents({ search: search || undefined, level: level || undefined, isDataStale: isDataStale || undefined, sort, page: params.page }),
    [search, level, isDataStale, sort, params.page],
    { cacheAs: 'advisor-students' }
  );
  const counts = useCaseloadCounts(data);
  usePageInRange(data?.page, params.setPage);
  const students = data?.content || [];
  const isFiltering = Boolean(search || level || isDataStale);
  const levelCount: Record<string, number | undefined> = { HIGH: counts.data?.high, MEDIUM: counts.data?.medium };

  let body;
  if (loading && !data) body = <TableSkeleton headers={HEADERS} rows={6} label="Loading your students..." />;
  else if (error) body = <ErrorBox message={error} onRetry={reload} />;
  else if (students.length === 0) {
    body = (
      <EmptyState
        title={isFiltering ? 'No students match' : 'No students assigned yet'}
        description={isFiltering ? 'Try another search or filter.' : 'An administrator assigns students to advisors.'}
      />
    );
  } else {
    body = (
      <>
        <StudentTable students={students} />
        <StudentList students={students} />
        {data && <Pagination page={data.page} onPage={params.setPage} noun="students" />}
      </>
    );
  }

  return (
    <div>
      <TopLine>Students</TopLine>
      {counts.loading && !counts.data ? <Skeleton className="h-11 w-[520px] max-w-full mb-3" /> : <CaseloadAnswer counts={counts.data} />}
      {counts.error && !counts.data && (
        <p className="m-0 mt-3 text-sm text-fg-2" role="alert">
          Could not count your students by risk.{' '}
          <button type="button" onClick={counts.reload} className="bg-transparent border-0 p-0 text-accent font-medium cursor-pointer font-inherit hover:underline rounded-[2px]">Try again</button>
        </p>
      )}

      <div className="flex flex-col gap-4 mt-10 mb-2">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="flex gap-6 overflow-x-auto" role="group" aria-label="Risk level">
            {LEVELS.map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={level === value}
                onClick={() => params.set('level', value || null)}
                className={cn(
                  'pb-1.5 border-0 border-b-2 bg-transparent text-[15px] cursor-pointer font-inherit whitespace-nowrap',
                  level === value ? 'border-accent text-fg font-semibold' : 'border-transparent text-fg-2 hover:text-fg'
                )}
              >
                {label}
                {levelCount[value] ? <span className="ml-1.5 font-mono text-xs text-fg-3">{levelCount[value]}</span> : null}
              </button>
            ))}
          </div>
          <Select
            value={sort}
            onChange={v => params.set('sort', v === 'name' ? 'name' : null)}
            ariaLabel="Sort students"
            options={[{ value: 'risk', label: 'Highest risk first' }, { value: 'name', label: 'By name' }]}
            className="sm:w-48"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <SearchInput value={search} onChange={value => params.set('search', value || null)} placeholder="Search name or student ID..." label="Search students" className="sm:max-w-[360px]" />
          <label className="flex items-center gap-2 text-sm text-fg-2 cursor-pointer">
            <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={isDataStale} onChange={e => params.set('isDataStale', e.target.checked ? 'true' : null)} />
            Only data that may be out of date
          </label>
        </div>
      </div>
      {body}
    </div>
  );
}
