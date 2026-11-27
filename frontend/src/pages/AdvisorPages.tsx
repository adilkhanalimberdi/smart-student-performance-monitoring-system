import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  PageHeader, RiskIndicator, Tabs, Table, TD, LinkRow, CellLink, Btn, EmptyState,
  FetchedAt, LoadingBox, ErrorBox, SduSyncSummary, SduNotReady, SduUnavailable, InsightPanel, AssistantChat,
  SearchInput, Pagination, Select,
} from '../components';
import type { SduConnectionStatus } from '../types';
import { advisorService } from '../service';
import { toRiskLevel, useBack, useLoad, useListParams, usePageInRange, mainFactorText, fmtNum, fmtDateTime, sduPending, sduFailed, sduDatasetReady, FROM_APP } from '../utils';
import { cn } from '../utils/cn';
import { advisorStudentUrl, paths, toAdvisorStudentTab, type AdvisorStudentTab } from '../routes';
import {
  RiskAndGpa, CurrentCourses, RiskTrend, AlertList, AlertInbox, GradesTable, TranscriptTable,
} from './StudentPages';

export function SduStatusLabel({ status }: { status: SduConnectionStatus | null }) {
  if (status === 'CONNECTED') return <span className="text-xs font-medium text-risk-low">Connected</span>;
  if (!status) return <span className="text-xs text-fg-subtle">Never connected</span>;
  const label = status === 'REVOKED' ? 'Disconnected' : status === 'EXPIRED' ? 'Expired' : 'Reconnect needed';
  return <span className="text-xs font-medium text-risk-high">{label}</span>;
}

// ---- Advisor caseload (US16) ----
const LEVELS = [['', 'All'], ['HIGH', 'High'], ['MEDIUM', 'Medium'], ['LOW', 'Low']] as const;
const TREND: Record<string, { symbol: string; label: string; className: string }> = {
  RISING: { symbol: '↑', label: 'Risk rising', className: 'text-risk-high' },
  FALLING: { symbol: '↓', label: 'Risk falling', className: 'text-risk-low' },
  FLAT: { symbol: '→', label: 'Risk unchanged', className: 'text-fg-muted' },
};

export function AdvisorDashboard() {
  const params = useListParams();
  const search = params.get('search');
  const levelParam = params.get('level');
  const level = levelParam === 'HIGH' || levelParam === 'MEDIUM' || levelParam === 'LOW' ? levelParam : '';
  const isDataStale = params.get('isDataStale') === 'true';
  const sort = params.get('sort') === 'name' ? 'name' : 'risk';
  const { data, error, loading, reload } = useLoad(
    () => advisorService.getStudents({ search: search || undefined, level: level || undefined, isDataStale: isDataStale || undefined, sort, page: params.page }),
    [search, level, isDataStale, sort, params.page]
  );
  usePageInRange(data?.page, params.setPage);
  const students = data?.content || [];
  const isFiltering = Boolean(search || level || isDataStale);

  return (
    <div>
      <PageHeader
        title="My Students"
        description={`${data?.page.totalElements ?? 0} ${data?.page.totalElements === 1 ? 'student' : 'students'}${isFiltering ? ' match' : ' assigned'} · ${sort === 'name' ? 'by name' : 'highest risk first'}`}
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 mb-4">
        <SearchInput value={search} onChange={value => params.set('search', value || null)} placeholder="Search name or student ID..." label="Search students" />
        <div className="flex gap-1.5" role="group" aria-label="Risk level">
          {LEVELS.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={level === value}
              onClick={() => params.set('level', value || null)}
              className={cn(
                'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
                level === value ? 'bg-surface-muted text-fg border-border font-medium' : 'bg-transparent text-fg-muted border-border font-normal hover:text-fg'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-fg-muted cursor-pointer">
          <input type="checkbox" checked={isDataStale} onChange={e => params.set('isDataStale', e.target.checked ? 'true' : null)} />
          Data may be out of date
        </label>
        <Select
          value={sort}
          onChange={v => params.set('sort', v === 'name' ? 'name' : null)}
          options={[{ value: 'risk', label: 'Highest risk first' }, { value: 'name', label: 'By name' }]}
          className="py-1 text-xs sm:w-44"
        />
      </div>

      {loading && !data ? (
        <LoadingBox label="Loading your students..." headers={['Student', 'Risk', 'Main factor', 'Trend', 'GPA', 'Data']} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : students.length === 0 ? (
        <EmptyState
          title={isFiltering ? 'No students match' : "You don't have any assigned students"}
          description={isFiltering ? 'Try another search or filter.' : 'An administrator assigns students to advisors.'}
        />
      ) : (
        <>
          <Table headers={['Student', 'Risk', 'Main factor', 'Trend', 'GPA', 'Data', '']}>
            {students.map(student => {
              const known = student.riskComputedAt != null && student.riskScore != null;
              const trend = student.trend ? TREND[student.trend] : null;
              return (
                <LinkRow key={student.id} to={advisorStudentUrl(student.id)} riskLevel={known ? toRiskLevel(student.riskLevel) : undefined}>
                  <TD>
                    <CellLink to={advisorStudentUrl(student.id)}>{student.fullName}</CellLink>
                    <div className="text-xs text-fg-muted">{[student.sduStudentId, student.program].filter(Boolean).join(' · ') || '—'}</div>
                  </TD>
                  <TD>
                    {known
                      ? <div className="flex items-center gap-2"><RiskIndicator level={toRiskLevel(student.riskLevel)} /><span className="text-xs text-fg-muted">{fmtNum(student.riskScore)}</span></div>
                      : <span className="text-xs text-fg-subtle" title="The risk has not been calculated from SDU data yet">Not calculated</span>}
                  </TD>
                  <TD muted><span className="text-xs">{known ? mainFactorText(student.mainFactor) : '—'}</span></TD>
                  <TD>{trend ? <span className={cn('text-sm', trend.className)} title={trend.label} aria-label={trend.label}>{trend.symbol}</span> : <span className="text-fg-subtle">—</span>}</TD>
                  <TD mono>{fmtNum(student.cumulativeGpa, 2)}</TD>
                  <TD>
                    <SduStatusLabel status={student.sduStatus} />
                    <div className={cn('text-[11px]', student.isDataStale ? 'text-risk-medium' : 'text-fg-muted')}>
                      {student.lastSuccessAt
                        ? `${student.isDataStale ? 'May be out of date · ' : 'Updated '}${fmtDateTime(student.lastSuccessAt)}`
                        : 'Never updated from SDU'}
                    </div>
                  </TD>
                  <TD><ChevronRight size={13} className="text-fg-subtle" /></TD>
                </LinkRow>
              );
            })}
          </Table>
          {data && <Pagination page={data.page} onPage={params.setPage} noun="students" />}
        </>
      )}
    </div>
  );
}

// ---- One student, as the advisor sees them ----
const tabLabels: Record<AdvisorStudentTab, string> = {
  overview: 'Overview',
  grades: 'Grades & Absences',
  transcript: 'Transcript',
  assistant: 'Assistant',
};

export function AdvisorStudentDetail() {
  const { studentId, tab: tabParam } = useParams();
  const tab = toAdvisorStudentTab(tabParam);
  const navigate = useNavigate();
  const location = useLocation();
  const onBack = useBack(paths.advisorHome);

  if (!studentId || !tab) return <Navigate to={paths.advisorHome} replace />;

  const onTab = (label: string) => {
    const next = (Object.keys(tabLabels) as AdvisorStudentTab[]).find(key => tabLabels[key] === label) || 'overview';
    // Keep the history state, so Back still knows whether the student was opened from inside the app
    navigate(advisorStudentUrl(studentId, next), { replace: true, state: location.state });
  };

  return <StudentDetailBody key={studentId} studentId={studentId} tab={tabLabels[tab]} onTab={onTab} onBack={onBack} />;
}

function StudentDetailBody({ studentId, tab, onTab, onBack }: {
  studentId: string;
  tab: string;
  onTab: (t: string) => void;
  onBack: () => void;
}) {
  const dashboard = useLoad(() => advisorService.getStudent(studentId), [studentId]);
  const grades = useLoad(
    () => Promise.all([advisorService.getGrades(studentId), advisorService.getAbsences(studentId)]),
    [studentId]
  );
  const transcript = useLoad(() => advisorService.getTranscript(studentId), [studentId]);
  const reloadDashboard = dashboard.reload;
  const reloadGrades = grades.reload;
  const reloadTranscript = transcript.reload;
  const syncing = dashboard.data?.sdu.syncing;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        reloadDashboard(); reloadGrades(); reloadTranscript();
      }
    }, syncing ? 2000 : 30000);
    return () => window.clearInterval(timer);
  }, [syncing, reloadDashboard, reloadGrades, reloadTranscript]);

  if (dashboard.loading && !dashboard.data) return <LoadingBox label="Loading student..." />;
  if (dashboard.error && !dashboard.data) return <ErrorBox message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data) return null;

  const data = dashboard.data;
  const { student, sdu } = data;

  return (
    <div>
      <PageHeader
        title={student.fullName}
        description={[student.sduStudentId, student.program, student.email].filter(Boolean).join(' · ')}
        actions={
          <Btn variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={13} /> Back
          </Btn>
        }
      />

      {!sdu.connected && (
        <div className="p-3 mb-5 border border-risk-medium/40 bg-risk-medium/5 rounded-[3px] text-xs text-fg">
          This student's SDU connection is not active, so the data below may be out of date
          (last synced {fmtDateTime(sdu.lastSuccessAt)}). Ask them to sign in with SDU again.
        </div>
      )}

      <SduSyncSummary status={sdu} />
      <Tabs tabs={['Overview', 'Grades & Absences', 'Transcript', 'Assistant']} active={tab} onChange={onTab} />

      {tab === 'Overview' && (
        <>
          <RiskAndGpa dashboard={data} />
          <InsightPanel studentId={studentId} />
          <CurrentCourses courses={data.courses} period={data.currentPeriod} fetchedAt={data.fetchedAt} sdu={sdu} />
          <RiskTrend points={data.riskHistory} pending={sduPending(sdu)} />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3">Student Alerts</div>
          <AlertList alerts={data.alerts} />
        </>
      )}

      {tab === 'Grades & Absences' && (
        grades.loading && !grades.data ? <LoadingBox headers={['Course', 'Term', 'Grade', 'Letter', 'Final', 'Credits', 'ECTS', 'Absences']} /> : grades.error ? <ErrorBox message={grades.error} onRetry={grades.reload} />
          : grades.data && grades.data[0].items.length + grades.data[1].items.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')
            ? sduPending(sdu) ? <LoadingBox label="Syncing grades and absences..." /> : sduFailed(sdu, 'grades', 'attendance') ? <SduUnavailable what="grades and absences" /> : <SduNotReady />
          : grades.data && (
            <>
              <div className="mb-3"><FetchedAt value={grades.data[0].fetchedAt} /></div>
              <GradesTable grades={grades.data[0].items} absences={grades.data[1].items} />
            </>
          )
      )}

      {tab === 'Assistant' && <AssistantChat studentId={studentId} />}

      {tab === 'Transcript' && (
        transcript.loading && !transcript.data ? <LoadingBox /> : transcript.error
          ? <ErrorBox message={transcript.error} onRetry={transcript.reload} />
          : !transcript.data?.items.length && !sduDatasetReady(sdu, 'transcript')
            ? sduPending(sdu) ? <LoadingBox label="Syncing transcript..." /> : sduFailed(sdu, 'transcript') ? <SduUnavailable what="transcript" /> : <SduNotReady />
          : <TranscriptTable items={transcript.data?.items || []} />
      )}
    </div>
  );
}

// ---- Advisor alerts ----
export function AdvisorAlerts() {
  const navigate = useNavigate();
  return (
    <AlertInbox
      description="Risk changes and absence limits of your students"
      load={advisorService.getAlerts}
      onOpenStudent={id => navigate(advisorStudentUrl(id), { state: FROM_APP })}
    />
  );
}
