import { ChevronRight, Sparkles } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  PageHeader, RiskIndicator, Table, TR, TD, Divider, EmptyState,
  FetchedAt, ErrorBox, Skeleton, TableSkeleton, LimitBar,
} from '../components';
import type { AbsenceLimits, CourseDetail, CourseRef } from '../types';
import { advisorService, studentService } from '../service';
import { aiService } from '../service/aiService';
import { toRiskLevel, useLoad, fmtNum, termLabel } from '../utils';
import { absenceStatus, courseRiskReason } from '../utils/courses';
import { fmtPercent } from '../utils/format';
import { absenceMargin } from '../utils/riskText';
import { advisorStudentUrl, courseRefFromLocation, paths } from '../routes';

const SCHEDULE_HEADERS = ['Day', 'Time', 'Type', 'Room', 'Teacher'];
const DEFAULT_WARN = 15;

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="py-4 sm:py-0 sm:px-6 first:sm:pl-0 border-b sm:border-b-0 sm:border-r last:border-0 border-border">
      <div className="text-[11px] text-fg-muted mb-1">{label}</div>
      {children}
    </div>
  );
}

function FactValue({ children, isMissing = false }: { children: React.ReactNode; isMissing?: boolean }) {
  return <div className={isMissing ? 'text-xl font-semibold text-fg-subtle' : 'text-xl font-semibold text-fg tabular-nums'}>{children}</div>;
}

/** Whose course an advisor is looking at. */
interface CourseOwner {
  name: string;
  url: string;
}

function Breadcrumbs({ lesson, to, student }: { lesson?: string; to: string; student?: CourseOwner }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 mb-3 text-xs text-fg-muted">
      {student && <><Link to={student.url} className="text-accent no-underline hover:underline">{student.name}</Link><ChevronRight size={12} aria-hidden /></>}
      <Link to={to} className="text-accent no-underline hover:underline">Courses</Link>
      {lesson && <><ChevronRight size={12} aria-hidden /><span className="text-fg truncate" aria-current="page">{lesson}</span></>}
    </nav>
  );
}

// ---- Course detail ----

/** The student's own course page. */
export function CourseDetailPage() {
  const location = useLocation();
  return (
    <CourseView
      course={courseRefFromLocation(location.pathname, location.search)}
      coursesUrl={paths.studentCourses}
      loadCourse={studentService.getCourse}
      loadLimits={studentService.getAbsenceLimits}
      assistantUrl={lesson => `${paths.studentAssistant}?ask=${encodeURIComponent(`What should I do in ${lesson} this term?`)}`}
      planUrl={`${paths.studentRecord}?tab=plan`}
    />
  );
}

/** The same page for an advisor's student (US11 scenario 3). */
export function AdvisorCoursePage() {
  const { studentId = '' } = useParams();
  const location = useLocation();
  const coursesUrl = advisorStudentUrl(studentId, 'courses');
  const dashboard = useLoad(() => advisorService.getStudent(studentId), [studentId]);
  return (
    <CourseView
      key={studentId}
      course={courseRefFromLocation(location.pathname, location.search, coursesUrl)}
      coursesUrl={coursesUrl}
      loadCourse={ref => advisorService.getCourse(studentId, ref)}
      loadLimits={() => advisorService.getAbsenceLimits(studentId)}
      planUrl={advisorStudentUrl(studentId, 'record')}
      student={{ name: dashboard.data?.student.fullName ?? 'Student', url: advisorStudentUrl(studentId) }}
    />
  );
}

/** One course (UX_REDESIGN §3.3): grade, absences against the limit and course risk, then timetable and plan. */
function CourseView({ course, coursesUrl, loadCourse, loadLimits, assistantUrl, planUrl, student }: {
  course: CourseRef | null;
  coursesUrl: string;
  loadCourse: (ref: CourseRef) => Promise<CourseDetail>;
  loadLimits: () => Promise<AbsenceLimits>;
  /** Asks the student's own assistant; advisors have theirs on the student's page. */
  assistantUrl?: (lesson: string) => string;
  planUrl: string;
  student?: CourseOwner;
}) {
  const { data, error, loading, reload } = useLoad(
    () => (course ? loadCourse(course) : Promise.resolve(null)),
    [course?.lesson, course?.year, course?.term]
  );
  const limits = useLoad(loadLimits);
  const ai = useLoad(() => aiService.getStatus());

  if (!course) {
    return (
      <div>
        <Breadcrumbs student={student} to={coursesUrl} />
        <EmptyState title="Course not found" description="This link does not point to a course. Open one from Courses." />
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading course...</span>
        <Breadcrumbs student={student} lesson={course.lesson} to={coursesUrl} />
        <Skeleton className="h-5 w-64 mb-2" />
        <Skeleton className="h-3 w-48 mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        <TableSkeleton headers={SCHEDULE_HEADERS} rows={3} />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div>
        <Breadcrumbs student={student} lesson={course.lesson} to={coursesUrl} />
        <ErrorBox message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return null;

  const { grade, studyPlan } = data;
  const warn = limits.data?.warnPercent ?? DEFAULT_WARN;
  const crit = data.absenceLimitPercent;
  const code = studyPlan?.courseCode || data.schedule.find(s => s.courseCode)?.courseCode;
  const credits = [grade?.credits != null ? `${fmtNum(grade.credits)} credits` : null, grade?.ects != null ? `${fmtNum(grade.ects)} ECTS` : null]
    .filter(Boolean).join(' · ');

  return (
    <div className="fade-in">
      <Breadcrumbs student={student} lesson={data.lesson} to={coursesUrl} />
      <PageHeader
        title={data.lesson}
        description={[student?.name, code, termLabel(data.year, data.term), credits, studyPlan?.courseType].filter(Boolean).join(' · ')}
        actions={<FetchedAt value={data.fetchedAt} />}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 mb-8">
        <Fact label="Grade">
          {grade?.finGrade != null ? (
            <>
              <FactValue>{fmtNum(grade.finGrade, 1)}</FactValue>
              <div className="text-xs text-fg-muted">Final{grade.letterGrade ? ` · ${grade.letterGrade}` : ''}</div>
            </>
          ) : grade?.grade != null ? (
            <>
              <FactValue>{fmtNum(grade.grade, 1)}</FactValue>
              <div className="text-xs text-fg-muted">In progress, final not issued yet</div>
            </>
          ) : (
            <>
              <FactValue isMissing>—</FactValue>
              <div className="text-xs text-fg-muted">No grade yet</div>
            </>
          )}
        </Fact>
        <Fact label="Absences">
          {data.absencePercent != null ? (
            <>
              <FactValue>{fmtPercent(data.absencePercent)}</FactValue>
              <LimitBar value={Number(data.absencePercent)} warn={warn} crit={crit} className="my-1.5 max-w-[200px]" />
              <div className="text-xs">
                <span className={absenceStatus(Number(data.absencePercent), warn, crit).className}>
                  {absenceStatus(Number(data.absencePercent), warn, crit).label}
                </span>
                <span className="text-fg-muted"> · {absenceMargin(Number(data.absencePercent), crit)}</span>
              </div>
            </>
          ) : (
            <>
              <FactValue isMissing>—</FactValue>
              <div className="text-xs text-fg-muted">SDU has no absences for this course</div>
            </>
          )}
        </Fact>
        <Fact label="Course risk">
          <div className="my-1"><RiskIndicator level={toRiskLevel(data.riskLevel)} /></div>
          <div className="text-xs text-fg-muted">{courseRiskReason(data)}</div>
        </Fact>
      </div>

      {assistantUrl && ai.data?.isChatEnabled && (
        <Link
          to={assistantUrl(data.lesson)}
          className="inline-flex items-center gap-1.5 mb-8 text-xs text-accent no-underline hover:underline"
        >
          <Sparkles size={13} aria-hidden /> Ask the assistant about this course
        </Link>
      )}

      <Divider label="Timetable" />
      {data.schedule.length === 0 ? (
        <EmptyState title="No timetable slots" description="SDU's timetable has no lessons for this course." />
      ) : (
        <Table headers={SCHEDULE_HEADERS} className="mb-8">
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
          <dd className="m-0 text-fg">{studyPlan.semester ?? '—'}</dd>
          <dt className="text-fg-muted">Type</dt>
          <dd className="m-0 text-fg">{[studyPlan.courseType, studyPlan.electiveGroup].filter(Boolean).join(' · ') || '—'}</dd>
          <dt className="text-fg-muted">Credits / ECTS</dt>
          <dd className="m-0 text-fg">{fmtNum(studyPlan.credits)} / {fmtNum(studyPlan.ects)}</dd>
          <dt className="text-fg-muted">Prerequisites</dt>
          <dd className="m-0 text-fg">{studyPlan.requisites || 'None'}</dd>
          <dt className="text-fg-muted">Status</dt>
          <dd className={studyPlan.passed ? 'm-0 text-risk-low font-medium' : 'm-0 text-fg-muted'}>
            {studyPlan.passed ? 'Passed' : studyPlan.status || 'Not passed yet'}
          </dd>
        </dl>
      ) : (
        <EmptyState title="Not in the study plan" description="SDU's curriculum has no entry matching this course." />
      )}
      <Link to={planUrl} className="text-xs text-accent no-underline hover:underline">
        Open the full study plan
      </Link>
    </div>
  );
}
