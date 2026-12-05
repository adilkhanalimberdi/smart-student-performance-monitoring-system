import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Sparkles } from 'lucide-react';
import {
  RiskIndicator, Tabs, Btn, EmptyState, FetchedAt, LoadingBox, ErrorBox, SduNotReady, SduUnavailable, InsightPanel,
  AssistantChat, RiskEquation, RiskScale, Section, Skeleton, TopLine, EquationSkeleton,
} from '../components';
import type { SduStatus, StudentDashboard } from '../types';
import { advisorService } from '../service';
import { aiService } from '../service/aiService';
import { toRiskLevel, useBack, useLoad, fmtNum, fmtDateTime, sduPending, sduFailed, sduDatasetReady, datasetNames, FROM_APP, riskDataAsOf } from '../utils';
import { fmtGpa, fmtPercent, fmtRelative } from '../utils/format';
import { absenceLimits, riskSentence } from '../utils/riskText';
import { mergeCourses, sortCourses } from '../utils/courses';
import { advisorCourseUrl, advisorStudentUrl, paths, toAdvisorStudentTab, type AdvisorStudentTab } from '../routes';
import { AlertList, AlertInbox } from './Notifications';
import { StudyPlan, TranscriptTable } from './student/StudentRecord';
import { ScheduleAnswer, Timetable } from './SchedulePage';
import { NeedsAttention, RiskOverTime } from './student/StudentHome';
import { CoursesTable } from './student/StudentCourses';
import { StudentInterventions } from './advisor/Interventions';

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
  return <Section title="Study plan">{body}</Section>;
}

const RECENT_ALERTS = 3;

/** The risk as the student sees it, told about them: the score as a sum and the scale (D32); never summed here (D5). */
function AdvisorRiskAnswer({ data }: { data: StudentDashboard }) {
  const { student, sdu } = data;
  const drivers = data.riskDrivers ?? [];
  const level = toRiskLevel(student.riskLevel);
  if (student.riskScore == null || student.riskComputedAt == null) {
    return (
      <section aria-label="Risk">
        <p className="m-0 font-display font-semibold text-2xl sm:text-[32px] leading-[1.15] tracking-[-0.02em]">Risk not calculated yet.</p>
        <p className="m-0 mt-2 text-fg-2">SDU has not returned enough grades and absences for this student.</p>
      </section>
    );
  }
  const score = Number(student.riskScore);
  const dataDate = riskDataAsOf(sdu) || sdu.lastSuccessAt || student.riskComputedAt;
  return (
    <section aria-label="Risk">
      <p className="m-0 font-display font-semibold text-2xl sm:text-[32px] leading-[1.15] tracking-[-0.02em] max-w-[900px] text-balance">
        Risk is <span className="text-accent">{Math.round(score)}</span>. {riskSentence(student.riskLevel, drivers, true)}
      </p>
      {!sdu.riskUpToDate && dataDate && <p className="m-0 mt-2 text-sm text-fg-2">Based on data from {fmtDateTime(dataDate)}.</p>}
      {drivers.length > 0
        ? <RiskEquation drivers={drivers} score={score} level={level} className="mt-9" />
        : <div className="mt-6"><RiskIndicator level={level} suffix=" risk" /></div>}
      <RiskScale score={score} levels={data.riskLevels} className="mt-8" />
    </section>
  );
}

/** GPA and credits as quiet ruled rows beside the insight. */
function StudentFacts({ data }: { data: StudentDashboard }) {
  const { student } = data;
  const rows: [string, string][] = [
    ['Cumulative GPA', fmtGpa(student.cumulativeGpa)],
    ['Credits', student.totalCredits != null ? `${fmtNum(student.totalCredits)}${student.totalEcts != null ? ` · ${fmtNum(student.totalEcts)} ECTS` : ''}` : '—'],
  ];
  return (
    <dl className="m-0 border-t-2 border-rule">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-3 border-b border-line">
          <dt className="text-sm text-fg-2">{label}</dt>
          <dd className="m-0 font-medium tabular-nums text-right">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function StudentPageSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading student...</span>
      <Skeleton className="h-3 w-24 mb-10" />
      <Skeleton className="h-11 w-80 max-w-full mb-3" />
      <Skeleton className="h-4 w-96 max-w-full mb-12" />
      <Skeleton className="h-8 w-full max-w-[640px] mb-8" />
      <EquationSkeleton />
    </div>
  );
}

function StudentDetailBody({ studentId, tab, onTab, onBack }: {
  studentId: string;
  tab: string;
  onTab: (t: string) => void;
  onBack: () => void;
}) {
  const dashboard = useLoad(() => advisorService.getStudent(studentId), [studentId], { cacheAs: 'advisor-student' });
  const grades = useLoad(
    () => Promise.all([advisorService.getGrades(studentId), advisorService.getAbsences(studentId)]),
    [studentId],
    { cacheAs: 'advisor-grades' }
  );
  const transcript = useLoad(() => advisorService.getTranscript(studentId), [studentId], { cacheAs: 'advisor-transcript' });
  const ai = useLoad(() => aiService.getStatus(), [], { cacheAs: 'ai-status' });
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

  if (dashboard.loading && !dashboard.data) return <StudentPageSkeleton />;
  if (dashboard.error && !dashboard.data) return <ErrorBox message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data) return null;

  const data = dashboard.data;
  const { student, sdu } = data;
  const note = freshnessNote(sdu);
  const { warn, crit } = absenceLimits(data.riskDrivers ?? []);

  const identity = [student.program, student.sduStudentId, student.email].filter(Boolean);

  return (
    <div>
      {/* The age of the data; when it may be old, the note under the name says why instead */}
      <TopLine status={!note && sdu.lastSuccessAt ? <span title={fmtDateTime(sdu.lastSuccessAt)}>Data from SDU {fmtRelative(sdu.lastSuccessAt)}</span> : null}>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-[13px] text-fg-2 cursor-pointer font-inherit hover:text-fg rounded-[2px]">
          {/* Back, not "Students": a student opened from Notifications or Follow-ups goes back there */}
          <ArrowLeft size={14} aria-hidden /> Back
        </button>
      </TopLine>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em]">{student.fullName}</h1>
          {identity.length > 0 && (
            <p className="m-0 mt-2.5 text-[15px] text-fg-2 break-words">
              {identity.map((part, index) => (
                <span key={part}>{index > 0 && ' · '}<span className={part === student.sduStudentId ? 'font-mono text-[13px]' : undefined}>{part}</span></span>
              ))}
            </p>
          )}
          {/* Overview opens with the risk itself; the other tabs keep it in sight in one line */}
          {tab !== 'Overview' && (
            <p className="m-0 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-2">
              {student.riskScore != null && student.riskComputedAt != null
                ? <span className="inline-flex items-center gap-2"><span className="font-semibold text-fg tabular-nums">Risk {Math.round(Number(student.riskScore))}</span><RiskIndicator level={toRiskLevel(student.riskLevel)} className="text-[13px]" /></span>
                : <span>Risk not calculated yet</span>}
              <span>GPA {fmtGpa(student.cumulativeGpa)}</span>
            </p>
          )}
        </div>
        {ai.data?.isChatEnabled && tab !== 'Assistant' && (
          <Btn variant="secondary" onClick={() => onTab('Assistant')}>
            <Sparkles size={16} aria-hidden /> Ask the assistant
          </Btn>
        )}
      </div>

      {note && <p role="note" className="m-0 mt-7 px-4 py-3 bg-soft border-l-2 border-risk-medium rounded-r-[4px] text-sm text-fg">{note}</p>}

      <Tabs tabs={['Overview', 'Courses', 'Schedule', 'Record', 'Follow-ups', 'Assistant']} active={tab} onChange={onTab} className="mt-10" />

      {tab === 'Overview' && (
        <div className="fade-in">
          <AdvisorRiskAnswer data={data} />
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-x-14 mt-14">
            <div className="min-w-0">
              <NeedsAttention dashboard={data} courseLink={ref => advisorCourseUrl(studentId, ref)} />
              <RiskOverTime dashboard={data} />
            </div>
            <div className="min-w-0 flex flex-col gap-10 mt-14 xl:mt-0">
              <InsightPanel studentId={studentId} />
              <StudentFacts data={data} />
              {data.alerts.length > 0 && (
                <Section title="Recent alerts" className="mt-0" aside={data.alerts.length > RECENT_ALERTS ? `Latest ${RECENT_ALERTS} of ${data.alerts.length}` : undefined}>
                  <AlertList alerts={data.alerts.slice(0, RECENT_ALERTS)} isReadOnly />
                </Section>
              )}
            </div>
          </div>
        </div>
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
              <p className="m-0 mt-3 text-[13px] text-fg-3">
                Absences are the share of classes missed. Thin mark: warning at {fmtPercent(warn)}. Thick mark: the limit at {fmtPercent(crit)}.
              </p>
            </>
          )
      )}

      {tab === 'Follow-ups' && <StudentInterventions studentId={studentId} />}

      {tab === 'Assistant' && <AssistantChat studentId={studentId} />}

      {tab === 'Record' && <Section title="Transcript">{
        transcript.loading && !transcript.data ? <LoadingBox /> : transcript.error
          ? <ErrorBox message={transcript.error} onRetry={transcript.reload} />
          : !transcript.data?.items.length && !sduDatasetReady(sdu, 'transcript')
            ? sduPending(sdu) ? <LoadingBox label="Syncing transcript..." /> : sduFailed(sdu, 'transcript') ? <SduUnavailable what="transcript" /> : <SduNotReady />
          : <div className="mt-4"><TranscriptTable items={transcript.data?.items || []} isTotalShown /></div>
      }</Section>}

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
      description="Risk changes and absence limits of your students. Opening an alert opens the student."
      load={advisorService.getAlerts}
      onOpenStudent={id => navigate(advisorStudentUrl(id), { state: FROM_APP })}
    />
  );
}
