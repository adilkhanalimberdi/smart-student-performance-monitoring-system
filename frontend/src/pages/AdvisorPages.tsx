import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Sparkles } from 'lucide-react';
import {
  PageHeader, RiskIndicator, Tabs, Table, TD, LinkRow, CellLink, Btn, EmptyState,
  FetchedAt, LoadingBox, ErrorBox, SduNotReady, SduUnavailable, InsightPanel, AssistantChat,
  SearchInput, Pagination, Select,
} from '../components';
import type { SduConnectionStatus, SduStatus } from '../types';
import { advisorService } from '../service';
import { aiService } from '../service/aiService';
import { toRiskLevel, useBack, useLoad, useListParams, usePageInRange, mainFactorText, fmtNum, fmtDateTime, sduPending, sduFailed, sduDatasetReady, datasetNames, FROM_APP } from '../utils';
import { fmtGpa, fmtPercent, fmtRelative, fmtRiskScore } from '../utils/format';
import { absenceLimits, riskSentence } from '../utils/riskText';
import { mergeCourses, sortCourses } from '../utils/courses';
import { cn } from '../utils/cn';
import { advisorCourseUrl, advisorStudentUrl, paths, toAdvisorStudentTab, type AdvisorStudentTab } from '../routes';
import { RiskDrivers, RiskTrend } from './StudentPages';
import { AlertList, AlertInbox } from './Notifications';
import { StudyPlan, TranscriptTable } from './student/StudentRecord';
import { ScheduleAnswer, Timetable } from './SchedulePage';
import { NeedsAttention } from './student/StudentHome';
import { CoursesTable } from './student/StudentCourses';
import { StudentInterventions } from './advisor/Interventions';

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
        <LoadingBox label="Loading your students..." headers={['Student', 'Risk', 'Main factor', 'Trend', 'GPA', 'Follow-ups', 'Data']} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : students.length === 0 ? (
        <EmptyState
          title={isFiltering ? 'No students match' : "You don't have any assigned students"}
          description={isFiltering ? 'Try another search or filter.' : 'An administrator assigns students to advisors.'}
        />
      ) : (
        <>
          <Table headers={['Student', 'Risk', 'Main factor', 'Trend', 'GPA', 'Follow-ups', 'Data', '']}>
            {students.map(student => {
              const known = student.riskComputedAt != null && student.riskScore != null;
              const trend = student.trend ? TREND[student.trend] : null;
              return (
                <LinkRow key={student.id} to={advisorStudentUrl(student.id)}>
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
                    {student.openInterventionCount > 0
                      ? <span className="text-xs font-medium text-risk-medium">{student.openInterventionCount} open</span>
                      : <span className="text-fg-subtle">—</span>}
                  </TD>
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
  courses: 'Courses',
  schedule: 'Schedule',
  record: 'Record',
  'follow-ups': 'Follow-ups',
  assistant: 'Assistant',
};

export function AdvisorStudentDetail() {
  const { studentId, tab: tabParam } = useParams();
  const tab = toAdvisorStudentTab(tabParam);
  const navigate = useNavigate();
  const location = useLocation();
  const onBack = useBack(paths.home);

  if (!studentId || !tab) return <Navigate to={paths.home} replace />;
  // An old tab name (grades, transcript) moves to the new address
  if (tabParam && tabParam !== tab) return <Navigate to={advisorStudentUrl(studentId, tab)} replace state={location.state} />;

  const onTab = (label: string) => {
    const next = (Object.keys(tabLabels) as AdvisorStudentTab[]).find(key => tabLabels[key] === label) || 'overview';
    // Keep the history state, so Back still knows whether the student was opened from inside the app
    navigate(advisorStudentUrl(studentId, next), { replace: true, state: location.state });
  };

  return <StudentDetailBody key={studentId} studentId={studentId} tab={tabLabels[tab]} onTab={onTab} onBack={onBack} />;
}

/**
 * Why the data may be old, naming what (US16 scenario 3): the connection is not active, or some datasets failed.
 * Null when everything is fresh.
 */
function freshnessNote(sdu: SduStatus): string | null {
  const lastUpdate = sdu.lastSuccessAt ? `last full update ${fmtDateTime(sdu.lastSuccessAt)}` : 'never updated from SDU';
  if (!sdu.connected) {
    return `The student's SDU connection is not active, so the data may be out of date (${lastUpdate}). Ask them to sign in with SDU again.`;
  }
  if (sdu.failedDatasets.length > 0) {
    return `Not updated in the last sync: ${sdu.failedDatasets.map(name => datasetNames[name]).join(', ')} (${lastUpdate}).`;
  }
  return null;
}

/** Data of one student, read again when a sync finishes; an empty answer from before that sync counts as loading. */
function useLoadAfterSync<T>(load: () => Promise<T>, studentId: string, sdu: SduStatus) {
  const { lastSyncAt } = sdu;
  const result = useLoad(() => load().then(data => ({ data, lastSyncAt })), [studentId, lastSyncAt]);
  const isFromBefore = result.data?.lastSyncAt !== lastSyncAt;
  return {
    data: result.data?.data ?? null,
    error: result.error,
    isLoading: !result.error && (result.loading || isFromBefore),
    reload: result.reload,
  };
}

/** The student's timetable, as they see it (US11). It is read again when a sync finishes. */
export function AdvisorSchedule({ studentId, sdu }: { studentId: string; sdu: SduStatus }) {
  const schedule = useLoadAfterSync(() => advisorService.getSchedule(studentId), studentId, sdu);
  const entries = schedule.data?.items ?? [];
  if (entries.length === 0 && (schedule.isLoading || sduPending(sdu))) {
    return <LoadingBox label="Loading schedule..." headers={['Course', 'Class Types', 'Per Week', 'Teacher']} />;
  }
  if (schedule.error) return <ErrorBox message={schedule.error} onRetry={schedule.reload} />;
  if (entries.length > 0) {
    return (
      <>
        <div className="mb-3"><FetchedAt value={schedule.data?.fetchedAt} /></div>
        <ScheduleAnswer entries={entries} />
        <Timetable entries={entries} />
      </>
    );
  }
  if (sduFailed(sdu, 'schedule')) return <SduUnavailable what="the schedule" />;
  return sduDatasetReady(sdu, 'schedule')
    ? <EmptyState title="No classes scheduled" description="SDU has not returned a schedule for the current term." />
    : <SduNotReady />;
}

/** The study plan under the transcript. */
export function AdvisorStudyPlan({ studentId, sdu }: { studentId: string; sdu: SduStatus }) {
  const plan = useLoadAfterSync(() => advisorService.getCurriculum(studentId), studentId, sdu);
  const courses = plan.data?.items ?? [];

  let body;
  if (courses.length === 0 && (plan.isLoading || sduPending(sdu))) {
    body = <LoadingBox label="Loading study plan..." headers={['Code', 'Course', 'ECTS', 'Type', 'Status']} />;
  } else if (plan.error) {
    body = <ErrorBox message={plan.error} onRetry={plan.reload} />;
  } else if (courses.length > 0) {
    body = <><div className="mb-3"><FetchedAt value={plan.data?.fetchedAt} /></div><StudyPlan courses={courses} /></>;
  } else if (sduFailed(sdu, 'curriculum')) {
    body = <SduUnavailable what="the study plan" />;
  } else {
    body = sduDatasetReady(sdu, 'curriculum')
      ? <EmptyState title="No study plan" description="SDU returned no courses for the student's curriculum." />
      : <SduNotReady />;
  }
  return <section className="mt-8"><SectionTitle>Study plan</SectionTitle>{body}</section>;
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="m-0 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{children}</h2>;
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
  const ai = useLoad(() => aiService.getStatus());
  const reloadDashboard = dashboard.reload;
  const reloadGrades = grades.reload;
  const reloadTranscript = transcript.reload;
  const isSyncing = dashboard.data?.sdu.syncing;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        reloadDashboard(); reloadGrades(); reloadTranscript();
      }
    }, isSyncing ? 2000 : 30000);
    return () => window.clearInterval(timer);
  }, [isSyncing, reloadDashboard, reloadGrades, reloadTranscript]);

  if (dashboard.loading && !dashboard.data) return <LoadingBox label="Loading student..." />;
  if (dashboard.error && !dashboard.data) return <ErrorBox message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data) return null;

  const data = dashboard.data;
  const { student, sdu } = data;
  const level = toRiskLevel(student.riskLevel);
  const isRiskKnown = student.riskScore != null && student.riskComputedAt != null;
  const note = freshnessNote(sdu);
  const { warn, crit } = absenceLimits(data.riskDrivers ?? []);

  return (
    <div>
      <PageHeader
        title={student.fullName}
        description={[student.program, student.sduStudentId, student.email].filter(Boolean).join(' · ')}
        actions={
          <div className="flex gap-2">
            {ai.data?.isChatEnabled && tab !== 'Assistant' && (
              <Btn variant="secondary" size="sm" onClick={() => onTab('Assistant')}>
                <Sparkles size={13} aria-hidden /> Ask assistant
              </Btn>
            )}
            <Btn variant="secondary" size="sm" onClick={onBack}>
              <ArrowLeft size={13} /> Back
            </Btn>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 -mt-2 mb-5 text-sm">
        {isRiskKnown ? (
          <span className="flex items-center gap-2">
            <RiskIndicator level={level} />
            <span className="text-fg-muted tabular-nums">{fmtRiskScore(student.riskScore)}</span>
          </span>
        ) : <span className="text-fg-muted">Risk not calculated yet</span>}
        <span className="text-xs text-fg-muted">GPA {fmtGpa(student.cumulativeGpa)}</span>
        {!note && sdu.lastSuccessAt && <span className="text-xs text-fg-muted" title={fmtDateTime(sdu.lastSuccessAt)}>Data updated {fmtRelative(sdu.lastSuccessAt)}</span>}
      </div>

      {note && (
        <div className="p-3 mb-5 border border-risk-medium/40 bg-risk-medium/5 rounded-[3px] text-xs text-fg" role="note">{note}</div>
      )}

      <Tabs tabs={['Overview', 'Courses', 'Schedule', 'Record', 'Follow-ups', 'Assistant']} active={tab} onChange={onTab} />

      {tab === 'Overview' && (
        <>
          <InsightPanel studentId={studentId} />
          {isRiskKnown && (data.riskDrivers ?? []).length > 0 && (
            <section className="mb-8">
              <SectionTitle>How the risk is made</SectionTitle>
              <p className="m-0 mb-3 text-sm text-fg">{riskSentence(student.riskLevel, data.riskDrivers ?? [])}</p>
              <RiskDrivers drivers={data.riskDrivers ?? []} isBare />
            </section>
          )}
          <NeedsAttention dashboard={data} courseLink={ref => advisorCourseUrl(studentId, ref)} />
          {data.alerts.length > 0 && (
            <section className="mb-8">
              <SectionTitle>Recent alerts about this student</SectionTitle>
              <AlertList alerts={data.alerts} />
            </section>
          )}
          {data.riskHistory.length >= 2 && <RiskTrend points={data.riskHistory} />}
        </>
      )}

      {tab === 'Courses' && (
        grades.loading && !grades.data ? <LoadingBox headers={['Course', 'Grade', 'Absences', 'Credits']} /> : grades.error ? <ErrorBox message={grades.error} onRetry={grades.reload} />
          : grades.data && grades.data[0].items.length + grades.data[1].items.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')
            ? sduPending(sdu) ? <LoadingBox label="Syncing grades and absences..." /> : sduFailed(sdu, 'grades', 'attendance') ? <SduUnavailable what="grades and absences" /> : <SduNotReady />
          : grades.data && (
            <>
              <div className="mb-3"><FetchedAt value={grades.data[0].fetchedAt} /></div>
              <CoursesTable rows={sortCourses(mergeCourses(grades.data[0].items, grades.data[1].items), false)} warn={warn} crit={crit} isAllTerms
                courseLink={row => advisorCourseUrl(studentId, { lesson: row.lesson, year: row.year, term: row.term })} />
              <p className="text-[11px] text-fg-subtle mt-3">
                Absences: share of classes missed. A warning starts at {fmtPercent(warn)}, the limit is {fmtPercent(crit)}.
              </p>
            </>
          )
      )}

      {tab === 'Follow-ups' && <StudentInterventions studentId={studentId} />}

      {tab === 'Assistant' && <AssistantChat studentId={studentId} />}

      {tab === 'Record' && (
        transcript.loading && !transcript.data ? <LoadingBox /> : transcript.error
          ? <ErrorBox message={transcript.error} onRetry={transcript.reload} />
          : !transcript.data?.items.length && !sduDatasetReady(sdu, 'transcript')
            ? sduPending(sdu) ? <LoadingBox label="Syncing transcript..." /> : sduFailed(sdu, 'transcript') ? <SduUnavailable what="transcript" /> : <SduNotReady />
          : <TranscriptTable items={transcript.data?.items || []} isTotalShown />
      )}

      {tab === 'Record' && <AdvisorStudyPlan studentId={studentId} sdu={sdu} />}

      {tab === 'Schedule' && <AdvisorSchedule studentId={studentId} sdu={sdu} />}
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
