import { ChevronRight, Sparkles } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  RiskIndicator, EmptyState, FetchedAt, ErrorBox, Skeleton, TableSkeleton, LimitTrack, TopLine, Figure, FigureRow,
  Section,
} from '../components';
import type { AbsenceLimits, CourseDetail, CourseRef } from '../types';
import { advisorService, studentService } from '../service';
import { aiService } from '../service/aiService';
import { toRiskLevel, useLoad, fmtNum, termLabel } from '../utils';
import { absenceStatus, courseRiskReason } from '../utils/courses';
import { cn } from '../utils/cn';
import { buttonClass } from '../utils/buttonClass';
import { fmtGrade, fmtPercent } from '../utils/format';
import { absenceMargin } from '../utils/riskText';
import { advisorStudentUrl, courseRefFromLocation, paths } from '../routes';

const SCHEDULE_HEADERS = ['Day', 'Time', 'Type', 'Room', 'Teacher'];
const DEFAULT_WARN = 15;

/** Whose course an advisor is looking at. */
interface CourseOwner {
  name: string;
  url: string;
}

function Breadcrumbs({ lesson, to, student }: { lesson?: string; to: string; student?: CourseOwner }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 min-w-0">
      {student && <><Link to={student.url} className="text-fg-2 no-underline hover:text-fg hover:underline">{student.name}</Link><ChevronRight size={13} className="text-fg-3 shrink-0" aria-hidden /></>}
      <Link to={to} className="text-fg-2 no-underline hover:text-fg hover:underline">Courses</Link>
      {lesson && <><ChevronRight size={13} className="text-fg-3 shrink-0" aria-hidden /><span className="text-fg truncate" aria-current="page">{lesson}</span></>}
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
      coursesUrl={paths.courses}
      loadCourse={studentService.getCourse}
      loadLimits={studentService.getAbsenceLimits}
      assistantUrl={lesson => `${paths.assistant}?ask=${encodeURIComponent(`What should I do in ${lesson} this term?`)}`}
      planUrl={`${paths.record}?tab=plan`}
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
    [course?.lesson, course?.year, course?.term],
    // An advisor's view of a course is remembered apart from the student's own
    { cacheAs: student ? `course-of-${student.url}` : 'my-course' }
  );
  const limits = useLoad(loadLimits, [], { cacheAs: student ? `absence-limits-of-${student.url}` : 'student-absence-limits' });
  const ai = useLoad(() => aiService.getStatus(), [], { cacheAs: 'ai-status' });

  if (!course) {
    return (
      <div>
        <TopLine><Breadcrumbs student={student} to={coursesUrl} /></TopLine>
        <EmptyState title="Course not found" description="This link does not point to a course. Open one from Courses." />
      </div>
    );
  }
  if (loading && !data) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading course...</span>
        <TopLine><Breadcrumbs student={student} lesson={course.lesson} to={coursesUrl} /></TopLine>
        <Skeleton className="h-10 w-80 max-w-full mb-3" />
        <Skeleton className="h-4 w-56 mb-12" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-5 mb-14 border-t-2 border-line">
          <Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" />
        </div>
        <TableSkeleton headers={SCHEDULE_HEADERS} rows={3} />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div>
        <TopLine><Breadcrumbs student={student} lesson={course.lesson} to={coursesUrl} /></TopLine>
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
  const absence = data.absencePercent != null ? Number(data.absencePercent) : null;
  const absenceWord = absence != null ? absenceStatus(absence, warn, crit) : null;
  const letter = grade?.letterGrade;

  return (
    <div className="fade-in">
      <TopLine status={<FetchedAt value={data.fetchedAt} className="text-[13px]" />}>
        <Breadcrumbs student={student} lesson={data.lesson} to={coursesUrl} />
      </TopLine>

      <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] text-balance">{data.lesson}</h1>
      <p className="m-0 mt-2 text-fg-2">
        {[student?.name, code, termLabel(data.year, data.term), credits, studyPlan?.courseType].filter(Boolean).join(' · ')}
      </p>

      <FigureRow className="mt-10">
        <Figure
          label={grade?.finGrade != null ? 'Final grade' : 'Current grade'}
          value={fmtGrade(grade?.finGrade ?? grade?.grade)}
          sub={grade?.finGrade != null
            ? (letter ? `Final · ${letter}` : 'Final')
            : grade?.grade != null ? 'In progress, final not issued yet' : 'No grade yet'}
        />
        <Figure
          label="Absences"
          value={absence != null ? fmtPercent(absence) : '—'}
          sub={absence != null && absenceWord ? (
            <>
              <LimitTrack value={absence} warn={warn} crit={crit} isValueShown={false} className="my-2" />
              <span className={cn(absenceWord.className, 'font-medium')}>{absenceWord.label}</span>
              <span> · {absenceMargin(absence, crit)}</span>
            </>
          ) : 'SDU has no absences for this course'}
        />
        <Figure
          label="Course risk"
          value={<RiskIndicator level={toRiskLevel(data.riskLevel)} className="text-[28px] sm:text-[32px] gap-3" />}
          sub={courseRiskReason(data)}
        />
      </FigureRow>

      {assistantUrl && ai.data?.isChatEnabled && (
        <Link to={assistantUrl(data.lesson)} className={cn(buttonClass('secondary'), 'mt-8')}>
          <Sparkles size={16} aria-hidden /> Ask the assistant about this course
        </Link>
      )}

      <Section title="Timetable">
        {data.schedule.length === 0 ? (
          <EmptyState title="No timetable slots" description="SDU's timetable has no lessons for this course." />
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr>{SCHEDULE_HEADERS.map((head, i) => <th key={head} className={cn('py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line', i >= 3 && 'hidden sm:table-cell')}>{head}</th>)}</tr>
            </thead>
            <tbody>
              {data.schedule.map((slot, i) => (
                <tr key={`${slot.section}-${slot.dayOfWeek}-${slot.startTime}-${i}`} className="border-b border-line align-top">
                  <td className="py-3.5 pr-5 font-medium">{slot.dayOfWeek || '—'}</td>
                  <td className="py-3.5 pr-5 font-mono text-[13px] whitespace-nowrap">{slot.startTime && slot.endTime ? `${slot.startTime}–${slot.endTime}` : '—'}</td>
                  <td className="py-3.5 pr-5 text-fg-2">
                    {[slot.lessonType, slot.section].filter(Boolean).join(' · ') || '—'}
                    <span className="sm:hidden block text-[13px]">{[slot.isOnline ? 'Online' : [slot.building, slot.room].filter(Boolean).join(' '), slot.teacher].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className="hidden sm:table-cell py-3.5 pr-5 text-fg-2">{slot.isOnline ? 'Online' : [slot.building, slot.room].filter(Boolean).join(' ') || '—'}</td>
                  <td className="hidden sm:table-cell py-3.5 text-fg-2">{slot.teacher || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Study plan" aside={<Link to={planUrl} className="text-accent font-medium no-underline hover:underline">Full study plan →</Link>}>
        {studyPlan ? (
          <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-8">
            {[
              ['Semester', studyPlan.semester ?? '—'],
              ['Type', [studyPlan.courseType, studyPlan.electiveGroup].filter(Boolean).join(' · ') || '—'],
              ['Credits / ECTS', `${fmtNum(studyPlan.credits)} / ${fmtNum(studyPlan.ects)}`],
              ['Prerequisites', studyPlan.requisites || 'None'],
            ].map(([term, detail]) => (
              <div key={term} className="contents">
                <dt className="py-3 border-b border-line text-fg-2">{term}</dt>
                <dd className="m-0 py-3 border-b border-line">{detail}</dd>
              </div>
            ))}
            <dt className="py-3 border-b border-line text-fg-2">Status</dt>
            <dd className={cn('m-0 py-3 border-b border-line', studyPlan.passed ? 'text-risk-low font-medium' : 'text-fg-2')}>
              {studyPlan.passed ? 'Passed' : studyPlan.status || 'Not passed yet'}
            </dd>
          </dl>
        ) : (
          <EmptyState title="Not in the study plan" description="SDU's curriculum has no entry matching this course." />
        )}
      </Section>
    </div>
  );
}
