import { ArrowLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PageHeader, RiskIndicator, Table, TR, TD, LinkRow, CellLink, Divider, EmptyState,
  FetchedAt, ErrorBox, FirstSyncNotice, SduUnavailable, Skeleton, TableSkeleton,
} from '../components';
import type { AbsenceLimitCourse, AbsenceStatus, Period } from '../types';
import { studentService } from '../service';
import { toRiskLevel, useLoad, useManualSync, useSduStatus, fmtNum, termLabel, sduPending, sduFailed } from '../utils';
import { cn } from '../utils/cn';
import { courseRefFromLocation, courseUrl, paths } from '../routes';

const SCHEDULE_HEADERS = ['Day', 'Time', 'Type', 'Room', 'Teacher'];
const LIMIT_HEADERS = ['Course', 'Absences', 'Limit used', 'Left before limit', 'Status'];

const statusStyle: Record<AbsenceStatus, { label: string; text: string; bar: string }> = {
  OK: { label: 'Safe', text: 'text-risk-low', bar: 'bg-risk-low' },
  WARNING: { label: 'Close to the limit', text: 'text-risk-medium', bar: 'bg-risk-medium' },
  CRITICAL: { label: 'Limit reached', text: 'text-risk-high', bar: 'bg-risk-high' },
};

function StatusLabel({ status }: { status: AbsenceStatus }) {
  const style = statusStyle[status];
  return <span className={cn('text-xs font-medium', style.text)}>{style.label}</span>;
}

function LimitBar({ used, status }: { used: number; status: AbsenceStatus }) {
  return (
    <div
      className="h-1.5 w-full min-w-[80px] rounded-full bg-border overflow-hidden"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={used}
      aria-label="Share of the absence limit used"
    >
      <div className={cn('h-full rounded-full', statusStyle[status].bar)} style={{ width: `${used}%` }} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="p-5 sm:px-6 border-b sm:border-b-0 sm:border-r last:border-r-0 border-border">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">{label}</div>
      {children}
    </div>
  );
}

const dash = <div className="text-[28px] font-semibold text-fg-subtle">—</div>;

// ---- Course detail ----

/** "Back" returns to wherever the course was opened from; a course opened from a link goes back to Courses. */
function useBack(fallback: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return () => (location.key === 'default' ? navigate(fallback) : navigate(-1));
}

export function CourseDetailPage() {
  const location = useLocation();
  const course = courseRefFromLocation(location.pathname, location.search);
  const onBack = useBack(paths.studentCourses);
  const { data, error, loading, reload } = useLoad(
    () => (course ? studentService.getCourse(course) : Promise.resolve(null)),
    [course?.lesson, course?.year, course?.term]
  );

  const back = (
    <button
      onClick={onBack}
      className="inline-flex items-center gap-1 bg-transparent border-0 p-0 mb-4 text-xs text-accent cursor-pointer font-inherit hover:underline"
    >
      <ArrowLeft size={12} /> Back
    </button>
  );

  if (!course) {
    return (
      <div>
        {back}
        <EmptyState title="Course not found" description="This link does not point to a course. Open one from the Dashboard or Grades & Absences." />
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading course...</span>
        {back}
        <Skeleton className="h-5 w-64 mb-2" />
        <Skeleton className="h-3 w-48 mb-6" />
        <TableSkeleton headers={SCHEDULE_HEADERS} rows={3} />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div>
        {back}
        <ErrorBox message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return null;

  const { grade, studyPlan } = data;
  const status = data.absenceStatus;
  const used = data.absencePercent != null && data.absenceLimitPercent > 0
    ? Math.min(100, Math.round((data.absencePercent / data.absenceLimitPercent) * 100))
    : 0;
  const left = data.absencePercent != null ? Math.max(0, data.absenceLimitPercent - data.absencePercent) : null;
  const code = studyPlan?.courseCode || data.schedule.find(s => s.courseCode)?.courseCode;

  return (
    <div className="fade-in">
      {back}
      <PageHeader
        title={data.lesson}
        description={[code, termLabel(data.year, data.term), studyPlan?.courseType].filter(Boolean).join(' · ')}
        actions={<FetchedAt value={data.fetchedAt} />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 border border-border rounded-[3px] bg-surface mb-6">
        <Fact label="Grade">
          {grade?.grade != null || grade?.letterGrade ? (
            <>
              <div className="text-[28px] font-semibold mb-1 text-fg">{fmtNum(grade?.grade, 1)}</div>
              <div className="text-xs text-fg-muted">
                {[grade?.letterGrade, grade?.finGrade != null ? `final ${fmtNum(grade.finGrade, 1)}` : null].filter(Boolean).join(' · ')
                  || (grade?.grade != null ? 'In progress, final grade not issued yet' : 'Not graded yet')}
              </div>
            </>
          ) : (
            <>
              {dash}
              <div className="text-xs text-fg-muted">SDU has no grade for this course yet</div>
            </>
          )}
        </Fact>
        <Fact label="Absences">
          {data.absencePercent != null && status ? (
            <>
              <div className="text-[28px] font-semibold mb-1 text-fg">{fmtNum(data.absencePercent, 0)}%</div>
              <div className="mb-1.5"><LimitBar used={used} status={status} /></div>
              <div className="text-xs text-fg-muted">
                <StatusLabel status={status} />
                {' · '}{left}% left before the {fmtNum(data.absenceLimitPercent, 0)}% limit
              </div>
            </>
          ) : (
            <>
              {dash}
              <div className="text-xs text-fg-muted">SDU has no absences for this course</div>
            </>
          )}
        </Fact>
        <Fact label="Risk">
          <div className="mb-1.5"><RiskIndicator level={toRiskLevel(data.riskLevel)} /></div>
          <div className="text-xs text-fg-muted">
            {[grade?.credits != null ? `${fmtNum(grade.credits)} credits` : null, grade?.ects != null ? `${fmtNum(grade.ects)} ECTS` : null]
              .filter(Boolean).join(' · ') || 'Credits not available'}
          </div>
        </Fact>
      </div>

      <Divider label="Timetable" />
      {data.schedule.length === 0 ? (
        <EmptyState
          title="No timetable slots"
          description="SDU's timetable has no lessons for this course."
        />
      ) : (
        <Table headers={SCHEDULE_HEADERS} className="mb-6">
          {data.schedule.map((s, i) => (
            <TR key={`${s.section}-${s.dayOfWeek}-${s.startTime}-${i}`}>
              <TD>{s.dayOfWeek || '—'}</TD>
              <TD mono>{s.startTime && s.endTime ? `${s.startTime}–${s.endTime}` : '—'}</TD>
              <TD muted>{[s.lessonType, s.section].filter(Boolean).join(' · ') || '—'}</TD>
              <TD muted>{s.isOnline ? 'Online' : [s.building, s.room].filter(Boolean).join(' ') || '—'}</TD>
              <TD muted>{s.teacher || '—'}</TD>
            </TR>
          ))}
        </Table>
      )}

      <Divider label="Study plan" />
      {studyPlan ? (
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1.5 text-[13px] mb-6">
          <dt className="text-fg-muted">Semester</dt>
          <dd className="text-fg">{studyPlan.semester ?? '—'}</dd>
          <dt className="text-fg-muted">Type</dt>
          <dd className="text-fg">{[studyPlan.courseType, studyPlan.electiveGroup].filter(Boolean).join(' · ') || '—'}</dd>
          <dt className="text-fg-muted">Credits / ECTS</dt>
          <dd className="text-fg">{fmtNum(studyPlan.credits)} / {fmtNum(studyPlan.ects)}</dd>
          <dt className="text-fg-muted">Prerequisites</dt>
          <dd className="text-fg">{studyPlan.requisites || 'None'}</dd>
          <dt className="text-fg-muted">Status</dt>
          <dd className={studyPlan.passed ? 'text-risk-low font-medium' : 'text-fg-muted'}>
            {studyPlan.passed ? 'Passed' : studyPlan.status || 'Not passed yet'}
          </dd>
        </dl>
      ) : (
        <EmptyState title="Not in your study plan" description="SDU's curriculum has no entry matching this course." />
      )}

      <Link to={paths.studentRecord} className="text-xs text-accent no-underline hover:underline">
        Open full transcript and study plan
      </Link>
    </div>
  );
}

// ---- Absence limit tracker ----

function LimitRow({ course, criticalPercent, period }: {
  course: AbsenceLimitCourse;
  criticalPercent: number;
  period: Period | null;
}) {
  const level = course.status === 'CRITICAL' ? 'high' : course.status === 'WARNING' ? 'medium' : 'low';
  const to = courseUrl({ lesson: course.lesson, year: period?.year, term: period?.term });
  return (
    <LinkRow to={to} riskLevel={level}>
      <TD><CellLink to={to}>{course.lesson}</CellLink></TD>
      <TD mono>{fmtNum(course.absencePercent, 0)}%</TD>
      <TD>
        <div className="flex items-center gap-2">
          <LimitBar used={course.usedPercent} status={course.status} />
          <span className="text-[11px] text-fg-muted whitespace-nowrap">{fmtNum(course.usedPercent, 0)}%</span>
        </div>
      </TD>
      <TD muted>
        {course.status === 'CRITICAL' ? `Over the ${fmtNum(criticalPercent, 0)}% limit` : `${fmtNum(course.remainingPercent, 0)}%`}
      </TD>
      <TD><StatusLabel status={course.status} /></TD>
    </LinkRow>
  );
}

export function AbsenceTracker() {
  const limits = useLoad(() => studentService.getAbsenceLimits());
  const sdu = useSduStatus(limits.reload);
  const manual = useManualSync(limits.reload);
  const pending = sduPending(sdu) || manual.syncing;
  const data = limits.data;
  const courses = data?.courses || [];
  const atRisk = courses.filter(c => c.status !== 'OK').length;

  let body;
  if (limits.loading && !data) {
    body = (
      <div className="border border-border rounded-[3px] bg-surface">
        <TableSkeleton headers={LIMIT_HEADERS} rows={5} label="Loading absences..." />
      </div>
    );
  } else if (limits.error) {
    body = <ErrorBox message={limits.error} onRetry={limits.reload} />;
  } else if (courses.length === 0 && pending) {
    body = (
      <div className="border border-border rounded-[3px] bg-surface">
        <TableSkeleton headers={LIMIT_HEADERS} rows={5} label="Loading absences from SDU..." />
      </div>
    );
  } else if (courses.length === 0 && sduFailed(sdu, 'attendance')) {
    body = <SduUnavailable what="absences" onRetry={manual.run} busy={manual.syncing} />;
  } else if (data && courses.length === 0) {
    body = <EmptyState title="No absences this term" description="SDU returned no absences for the current term." />;
  } else if (data) {
    body = (
      <div className="fade-in">
        <div
          className={cn(
            'mb-4 px-4 py-3 border border-border rounded-[3px] bg-surface text-[13px] border-l-[3px]',
            atRisk > 0 ? 'border-l-risk-medium' : 'border-l-risk-low'
          )}
        >
          {atRisk > 0
            ? `${atRisk} of ${courses.length} courses are at or near the ${fmtNum(data.criticalPercent, 0)}% absence limit.`
            : `All ${courses.length} courses are well within the ${fmtNum(data.criticalPercent, 0)}% absence limit.`}
        </div>
        <Table headers={LIMIT_HEADERS}>
          {courses.map(c => (
            <LimitRow key={c.lesson} course={c} criticalPercent={data.criticalPercent} period={data.period} />
          ))}
        </Table>
        <p className="text-[11px] text-fg-subtle mt-2">
          A course is flagged from {fmtNum(data.warnPercent, 0)}% missed classes; {fmtNum(data.criticalPercent, 0)}% is the critical limit.
          Click a course to see its details.
        </p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Absence Limits"
        description={data?.period ? `How close your absences are to the critical limit · ${termLabel(data.period.year, data.period.term)}` : 'How close your absences are to the critical limit'}
        actions={<FetchedAt value={data?.fetchedAt} pending={sdu?.syncing || manual.syncing} />}
      />
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}
      {body}
    </div>
  );
}
