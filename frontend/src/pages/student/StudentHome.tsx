import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import {
  ErrorBox, FirstSyncNotice, SduConnectionBanner, RefreshButton, TableSkeleton, AiPrivacyNote, LimitTrack,
  RiskEquation, RiskScale, Figure, FigureRow, Section, SectionLink, TrendChart, TopLine, SduState, RiskIndicator,
  SduUnavailable, SduNotReady, EmptyState, SduSyncSummary,
} from '../../components';
import type { CourseRef, CourseStatus, StudentDashboard, ScheduleEntry } from '../../types';
import { studentService } from '../../service';
import { aiService } from '../../service/aiService';
import {
  toRiskLevel, useLoad, useManualSync, sduPending, sduFailed, sduUsable, sduDatasetReady, riskDataAsOf, FROM_APP,
  needsSduSignIn,
} from '../../utils';
import { fmtDateTime, fmtGpa, fmtGrade, fmtNum, fmtShortDate, termLabel } from '../../utils/format';
import { absenceLimits, attentionReason, coursesNeedingAttention, riskSentence } from '../../utils/riskText';
import { courseTitle, lessonLabel, nextClass } from '../../utils/schedule';
import { courseUrl, paths } from '../../routes';
import { buttonClass } from '../../utils/buttonClass';
import { HomeSkeleton } from '../../components/HomeSkeleton';
import { ROW_LINK, ROW_LINK_ANCHOR } from '../../utils/rowLink';

// Opening Home refreshes data from SDU in the background when it is older than this
const AUTO_SYNC_AFTER_MS = 30 * 60 * 1000;
// While data is on its way from SDU, re-read saved data this often so it appears as soon as it lands
const PENDING_POLL_MS = 2000;
const IDLE_POLL_MS = 15000;

/** Re-reads saved data (never SDU itself) on an interval while the tab is visible. */
function usePolling(reload: () => void, intervalMs: number) {
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [reload, intervalMs]);
}

/** The first name, or null when SDU sent no name and the account carries the student id instead. */
function firstName(fullName: string | null | undefined): string | null {
  const first = fullName?.trim().split(/\s+/)[0];
  return first && !/\d/.test(first) ? first : null;
}

/** Why the risk cannot be shown yet, in one sentence. */
function unknownReason(dashboard: StudentDashboard): string {
  const sdu = dashboard.sdu;
  if (sduPending(sdu)) return 'Your grades and absences are on their way from SDU.';
  if (!sdu.connected) return 'Connect SDU so your grades and absences can be checked.';
  if (sduFailed(sdu, 'grades', 'attendance')) return 'SDU did not return your grades and absences. Try refreshing later.';
  return 'SDU has not returned grades or absences for this term yet.';
}

function isRiskKnown(dashboard: StudentDashboard): boolean {
  const { student, sdu } = dashboard;
  return student.riskScore != null && (sdu.riskUpToDate || Boolean(sdu.lastSuccessAt) || dashboard.riskHistory.length > 0);
}

/** The answer first (DESIGN_SYSTEM §1): the headline, the score as a sum, the scale. */
function RiskAnswer({ dashboard, isChatEnabled, onRefresh, isRefreshing }: {
  dashboard: StudentDashboard; isChatEnabled: boolean; onRefresh?: () => void; isRefreshing: boolean;
}) {
  const { student, sdu } = dashboard;
  const level = toRiskLevel(student.riskLevel);
  const drivers = dashboard.riskDrivers ?? [];
  const name = firstName(student.fullName);
  // The age of the data, not of the calculation (D24)
  const dataDate = riskDataAsOf(sdu) || sdu.lastSuccessAt || student.riskComputedAt;
  const question = `Why is my risk ${level}, and what should I do this week?`;

  if (!isRiskKnown(dashboard)) {
    return (
      <section aria-labelledby="answer">
        <h1 id="answer" className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] max-w-[900px]">
          Not enough data from SDU yet.
        </h1>
        <p className="m-0 mt-3 text-[17px] text-fg-2 max-w-[640px]">{unknownReason(dashboard)}</p>
        {onRefresh && <div className="mt-7"><RefreshButton onClick={onRefresh} busy={isRefreshing} size="md" /></div>}
      </section>
    );
  }

  const score = Number(student.riskScore);
  return (
    <section aria-labelledby="answer">
      <h1 id="answer" className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] max-w-[920px] text-balance">
        {name ? `${name}, your` : 'Your'} risk is <span className="text-accent">{Math.round(score)}</span>.{' '}
        {riskSentence(student.riskLevel, drivers)}
      </h1>
      {!sdu.riskUpToDate && dataDate && <p className="m-0 mt-3 text-sm text-fg-2">Based on data from {fmtDateTime(dataDate)}.</p>}

      {drivers.length > 0
        ? <RiskEquation drivers={drivers} score={score} level={level} className="mt-10" />
        : <div className="mt-8"><RiskIndicator level={level} suffix=" risk" /></div>}
      <RiskScale score={score} levels={dashboard.riskLevels} className="mt-8" />

      <div className="flex flex-wrap gap-2.5 mt-9">
        {isChatEnabled && (
          <Link to={`${paths.assistant}?ask=${encodeURIComponent(question)}`} className={buttonClass('primary')}>
            <Sparkles size={16} aria-hidden /> What can I do this week?
          </Link>
        )}
        <Link to={paths.courses} className={buttonClass('secondary')}>See courses</Link>
        {onRefresh && <RefreshButton onClick={onRefresh} busy={isRefreshing} size="md" />}
      </div>
    </section>
  );
}

/** Next class, GPA and credits between rules. */
function KeyFigures({ dashboard, schedule }: { dashboard: StudentDashboard; schedule: ScheduleEntry[] }) {
  const { student } = dashboard;
  const next = nextClass(schedule);
  const nextDetails = next ? [courseTitle(next.entry.courseName) || next.entry.courseCode, lessonLabel(next.entry), next.entry.isOnline ? 'Online' : next.entry.room].filter(Boolean).join(' · ') : null;
  return (
    <FigureRow className="mt-14">
      <Figure
        label={next ? `Next class · ${next.when}` : 'Next class'}
        value={next ? next.start : '—'}
        sub={next ? <Link to={paths.schedule} className="text-fg-2 no-underline hover:underline">{nextDetails}</Link> : 'No classes in the timetable'}
      />
      <Figure label="Cumulative GPA" value={fmtGpa(student.cumulativeGpa)} sub={student.cumulativeGpa != null ? 'from the transcript' : 'SDU has not sent the transcript yet'} />
      <Figure
        label="Credits"
        value={student.totalCredits != null ? fmtNum(student.totalCredits) : '—'}
        sub={student.totalEcts != null ? `${fmtNum(student.totalEcts)} ECTS` : 'from the transcript'}
      />
    </FigureRow>
  );
}

const RISK_RANK = { HIGH: 2, MEDIUM: 1, LOW: 0 } as const;

/** Riskiest first, then the most absences, then by name. */
function sortForHome(courses: CourseStatus[]): CourseStatus[] {
  return [...courses].sort((a, b) =>
    RISK_RANK[b.riskLevel] - RISK_RANK[a.riskLevel]
    || (b.absencePercent ?? -1) - (a.absencePercent ?? -1)
    || a.lesson.localeCompare(b.lesson));
}

/** "54" with "in progress", "90" with "A-", or just "no grade yet": half empty is normal during a term. */
function GradeValue({ grade, letter }: { grade: number | null; letter: string | null }) {
  const isInProgress = !letter || letter.toUpperCase() === 'IP';
  if (grade == null) return <span className="text-[13px] text-fg-3 whitespace-nowrap">no grade yet</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="font-display font-medium text-[22px] leading-none">{fmtGrade(grade)}</span>
      <span className="ml-1.5 text-xs text-fg-3">{isInProgress ? 'in progress' : letter}</span>
    </span>
  );
}

/**
 * This term's courses, riskiest first; a table on wide screens and a list on phones. Advisors pass their own `courseLink`.
 */
function TermCourses({ dashboard, courseLink = courseUrl, onRetry, isRetrying }: {
  dashboard: StudentDashboard;
  courseLink?: (ref: CourseRef) => string;
  onRetry?: () => void;
  isRetrying?: boolean;
}) {
  const { courses, currentPeriod: period, sdu } = dashboard;
  const { warn, crit } = absenceLimits(dashboard.riskDrivers ?? []);
  const link = (course: CourseStatus) => courseLink({ lesson: course.lesson, year: period?.year, term: period?.term });
  const sorted = sortForHome(courses);
  const hasNoData = (course: CourseStatus) => course.grade == null && course.absencePercent == null;

  let body: ReactNode;
  if (courses.length === 0 && sduPending(sdu)) {
    body = <TableSkeleton headers={['Course', 'Grade', 'Absences', 'Credits', 'Course risk']} rows={5} label="Loading this term's courses from SDU..." />;
  } else if (courses.length === 0 && sduFailed(sdu, 'grades', 'attendance')) {
    body = <SduUnavailable what="grades and absences" onRetry={onRetry} busy={isRetrying} />;
  } else if (courses.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')) {
    body = <SduNotReady />;
  } else if (courses.length === 0) {
    body = <EmptyState title="No courses this term" description="SDU returned no grades or absences for the current term." />;
  } else {
    body = (
      <>
        <table className="hidden sm:table w-full border-collapse fade-in">
          <thead>
            <tr>
              {['Course', 'Grade', 'Absences', 'Credits', 'Course risk'].map(head => (
                <th key={head} className="py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line">{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(course => (
              <tr key={course.lesson} className={ROW_LINK}>
                <td className="py-4 pr-5">
                  <Link to={link(course)} state={FROM_APP} className={ROW_LINK_ANCHOR}>{course.lesson}</Link>
                </td>
                <td className="py-4 pr-5"><GradeValue grade={course.grade} letter={course.letterGrade} /></td>
                <td className="py-4 pr-5"><LimitTrack value={course.absencePercent} warn={warn} crit={crit} /></td>
                <td className="py-4 pr-5 tabular-nums">{fmtNum(course.credits)}</td>
                <td className="py-4">{hasNoData(course) ? <span className="text-fg-3">—</span> : <RiskIndicator level={toRiskLevel(course.riskLevel)} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="sm:hidden m-0 p-0 list-none fade-in">
          {sorted.map(course => (
            <li key={course.lesson} className="border-b border-line">
              <Link to={link(course)} state={FROM_APP} className="block -mx-2 px-2 py-4 no-underline text-fg hover:bg-soft transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium">{course.lesson}</span>
                  {!hasNoData(course) && <RiskIndicator level={toRiskLevel(course.riskLevel)} className="text-[13px] shrink-0" />}
                </div>
                <div className="mt-2.5 grid grid-cols-[auto_1fr] items-center gap-x-5">
                  <GradeValue grade={course.grade} letter={course.letterGrade} />
                  <LimitTrack value={course.absencePercent} warn={warn} crit={crit} />
                </div>
                {RISK_RANK[course.riskLevel] > 0 && <div className="mt-2 text-[13px] text-fg-2">{attentionReason(course, warn, crit)}</div>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="m-0 mt-3 text-[13px] text-fg-3">
          Absences are the share of classes missed. Thin mark: warning at {fmtNum(warn)}%. Thick mark: the limit at {fmtNum(crit)}%.
        </p>
      </>
    );
  }

  return (
    <Section title="This term" aside={<SectionLink to={paths.courses}>All courses →</SectionLink>}>
      {body}
    </Section>
  );
}

/**
 * Up to three courses at warning or worse, each with why; one quiet line when all is fine. The advisor's student page
 * uses it; the student's Home shows the same courses at the top of This term.
 */
export function NeedsAttention({ dashboard, courseLink = courseUrl }: { dashboard: StudentDashboard; courseLink?: (ref: CourseRef) => string }) {
  const { warn, crit } = absenceLimits(dashboard.riskDrivers ?? []);
  const courses = coursesNeedingAttention(dashboard.courses, warn);
  if (dashboard.courses.length === 0) return null;
  const period = dashboard.currentPeriod;
  return (
    <Section title="Needs attention">
      {courses.length === 0 ? (
        <p className="m-0 py-4 text-fg-2 border-b border-line">All courses are within the limits.</p>
      ) : (
        <ul className="m-0 p-0 list-none">
          {courses.map(course => (
            <li key={course.lesson} className="border-b border-line">
              <Link
                to={courseLink({ lesson: course.lesson, year: period?.year, term: period?.term })}
                state={FROM_APP}
                className="flex items-start justify-between gap-4 py-4 no-underline text-fg hover:bg-soft"
              >
                <span className="min-w-0">
                  <span className="block font-medium">{course.lesson}</span>
                  <span className="block text-sm text-fg-2">{attentionReason(course, warn, crit)}</span>
                </span>
                <RiskIndicator level={toRiskLevel(course.riskLevel)} className="shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** The risk over time, when there are at least two points; shared with the advisor's student page. */
export function RiskOverTime({ dashboard, className }: { dashboard: StudentDashboard; className?: string }) {
  const points = dashboard.riskHistory;
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  return (
    <Section
      title="Risk over time"
      className={className}
      aside={`${Math.round(first.score)} on ${fmtShortDate(first.computedAt)} → ${Math.round(last.score)} on ${fmtShortDate(last.computedAt)}`}
    >
      <TrendChart points={points} levels={dashboard.riskLevels} />
    </Section>
  );
}

/** The student's Home: the answer and its proof first, then this term and the trend (DESIGN_SYSTEM §1). */
export function StudentHome() {
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard(), [], { cacheAs: 'student-dashboard' });
  const schedule = useLoad(() => studentService.getSchedule(), [], { cacheAs: 'student-schedule' });
  const ai = useLoad(() => aiService.getStatus(), [], { cacheAs: 'ai-status' });
  const manual = useManualSync(reload);
  const hasAutoSynced = useRef(false);

  const sdu = data?.sdu;
  const syncIfStale = useEffectEvent(() => {
    if (!sdu || hasAutoSynced.current) return;
    hasAutoSynced.current = true;
    const lastSync = sdu.lastSuccessAt ? new Date(sdu.lastSuccessAt).getTime() : 0;
    if (sduUsable(sdu) && !sdu.syncing && Date.now() - lastSync > AUTO_SYNC_AFTER_MS) {
      void manual.run();
    }
  });
  useEffect(() => {
    if (!sdu) return;
    // Deferred so Home renders first and the refresh runs outside the effect
    const timer = window.setTimeout(syncIfStale, 0);
    return () => window.clearTimeout(timer);
  }, [sdu]);

  const isPending = sduPending(sdu) || manual.syncing;
  usePolling(reload, isPending ? PENDING_POLL_MS : IDLE_POLL_MS);

  if (loading && !data) return <HomeSkeleton />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const { student } = data;
  const status = data.sdu;
  const isBusy = manual.syncing || status.syncing;
  const canRefresh = sduUsable(status);
  const context = [data.currentPeriod ? termLabel(data.currentPeriod.year, data.currentPeriod.term) : null, student.program].filter(Boolean).join(' · ');

  return (
    <div className="fade-in">
      <TopLine status={needsSduSignIn(status) ? null : <SduState status={status} />}>
        {context || 'Home'}
        {manual.failed && !isBusy && <span className="ml-3 text-fg-3">SDU did not answer, showing saved data</span>}
      </TopLine>

      <SduConnectionBanner status={status} />
      {/* Which data failed and why; the banner covers a needed sign-in */}
      {!needsSduSignIn(status) && <SduSyncSummary status={status} />}
      {status.connected && !status.lastSyncAt && <FirstSyncNotice />}

      <RiskAnswer
        dashboard={data}
        isChatEnabled={Boolean(ai.data?.isChatEnabled)}
        onRefresh={canRefresh ? manual.run : undefined}
        isRefreshing={isBusy}
      />
      <KeyFigures dashboard={data} schedule={schedule.data?.items ?? []} />
      <TermCourses dashboard={data} onRetry={canRefresh ? manual.run : undefined} isRetrying={isBusy} />
      <RiskOverTime dashboard={data} />

      {/* At the end, so the main figures do not move down when it appears */}
      <AiPrivacyNote dismissible />
    </div>
  );
}

export default StudentHome;
