import { useId, useMemo, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  Tabs, EmptyState, ErrorBox, FirstSyncNotice, SduUnavailable, SduConnectionBanner, SduSyncSummary,
  SduNotReady, Skeleton, TableSkeleton, TopLine, SduState,
} from '../../components';
import type { CurriculumCourse, TranscriptRecord } from '../../types';
import { studentService } from '../../service';
import {
  useLoad, useManualSync, useSduStatus, fmtNum, sduPending, sduFailed, sduDatasetReady, sduUsable, needsSduSignIn,
} from '../../utils';
import { fmtGpa, fmtGrade } from '../../utils/format';
import { bySemester, creditsOf, gpaOf, planProgress } from '../../utils/record';
import { cn } from '../../utils/cn';

const TRANSCRIPT_HEADERS = ['Code', 'Course', 'Credits', 'ECTS', 'Grade', 'Letter', 'Points'];
const PLAN_HEADERS = ['Code', 'Course', 'ECTS', 'Type', 'Status'];
const HEAD = 'py-3 pr-5 last:pr-0 text-left text-[13px] font-medium text-fg-3 border-b border-line';
// Fixed widths, so the columns of every semester line up
// Tables start at md (about 700px of content), where the course column keeps at least 180px
const TRANSCRIPT_WIDTHS = ['w-[110px]', '', 'w-[80px]', 'w-[70px]', 'w-[75px]', 'w-[70px]', 'w-[70px]'];
const PLAN_WIDTHS = ['w-[110px]', '', 'w-[70px]', 'w-[160px]', 'w-[150px]'];

/**
 * A semester that folds away: its heading over a 2 px rule, with the figures on the right, is a button that hides or
 * shows the rows. Open at first; a folded semester keeps its figures in view.
 */
export function SemesterBlock({ semester, aside, children }: { semester: number | null; aside: ReactNode; children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  const bodyId = useId();
  const title = semester != null ? `Semester ${semester}` : 'Other';
  return (
    <section aria-label={title} className="mt-8 first:mt-0">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={bodyId}
          onClick={() => setIsOpen(open => !open)}
          className="w-full flex items-baseline justify-between gap-4 pb-2 border-b-2 border-rule bg-transparent text-left text-fg cursor-pointer rounded-[2px] hover:text-accent"
        >
          <span className="inline-flex items-center gap-2 font-display font-semibold text-lg tracking-[-0.01em]">
            <ChevronDown size={18} aria-hidden className={cn('self-center text-fg-3 transition-transform duration-200 motion-reduce:transition-none', !isOpen && '-rotate-90')} />
            {title}
          </span>
          <span className="text-sm font-normal text-fg-2 tabular-nums text-right">{aside}</span>
        </button>
      </h3>
      {/* Rows 0fr to 1fr folds the block to its real height, whatever it holds; inert keeps folded rows out of tab order */}
      <div
        id={bodyId}
        inert={!isOpen}
        className={cn('grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}
      >
        <div className="min-h-0 overflow-hidden">{children}</div>
      </div>
    </section>
  );
}

function gradeOf(record: TranscriptRecord): string {
  return record.gradePercent != null ? fmtGrade(record.gradePercent) : record.grade || '—';
}

/**
 * Completed courses, one block per semester with its GPA and credits (US10); shared with the advisor's Record tab, which
 * shows the overall GPA and credits on top (`isTotalShown`) as the student's page has them in its heading.
 */
export function TranscriptTable({ items, isTotalShown = false }: { items: TranscriptRecord[]; isTotalShown?: boolean }) {
  const semesters = useMemo(() => bySemester(items), [items]);
  if (items.length === 0) {
    return <EmptyState title="No transcript records" description="SDU returned no completed courses for your transcript." />;
  }
  const totalGpa = gpaOf(items);
  return (
    <div className="fade-in">
      {isTotalShown && (
        <p className="m-0 mb-8 text-[17px] text-fg-2">
          {totalGpa != null && <>GPA <span className="font-semibold text-fg tabular-nums">{fmtGpa(totalGpa)}</span> · </>}
          {fmtNum(creditsOf(items))} credits earned
        </p>
      )}
      {semesters.map(({ semester, items: rows }) => {
        const gpa = gpaOf(rows);
        return (
          <SemesterBlock key={semester ?? 'other'} semester={semester} aside={[gpa != null ? `GPA ${fmtGpa(gpa)}` : null, `${fmtNum(creditsOf(rows))} credits`].filter(Boolean).join(' · ')}>
            <table className="hidden md:table w-full border-collapse table-fixed">
              <thead><tr>{TRANSCRIPT_HEADERS.map((head, i) => <th key={head} className={cn(HEAD, TRANSCRIPT_WIDTHS[i])}>{head}</th>)}</tr></thead>
              <tbody>
                {rows.map(record => (
                  <tr key={`${semester}-${record.courseCode}`} className="border-b border-line">
                    <td className="py-3.5 pr-5 font-mono text-[13px] text-fg-2 whitespace-nowrap">{record.courseCode}</td>
                    <td className="py-3.5 pr-5 font-medium">{record.courseName || '—'}</td>
                    <td className="py-3.5 pr-5 tabular-nums">{fmtNum(record.credits)}</td>
                    <td className="py-3.5 pr-5 tabular-nums">{fmtNum(record.ects)}</td>
                    <td className="py-3.5 pr-5 tabular-nums">{gradeOf(record)}</td>
                    <td className="py-3.5 pr-5 font-semibold">{record.letterGrade || record.traditionalGrade || '—'}</td>
                    <td className="py-3.5 tabular-nums">{fmtNum(record.gradePoint, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden m-0 p-0 list-none">
              {rows.map(record => (
                <li key={`${semester}-${record.courseCode}`} className="flex items-start justify-between gap-4 py-3.5 border-b border-line">
                  <span className="min-w-0">
                    <span className="block font-medium">{record.courseName || record.courseCode}</span>
                    <span className="block text-[13px] text-fg-2">
                      <span className="font-mono">{record.courseCode}</span> · {fmtNum(record.credits)} credits{record.ects != null && ` · ${fmtNum(record.ects)} ECTS`}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block font-display font-medium text-xl leading-none">{record.letterGrade || record.traditionalGrade || '—'}</span>
                    <span className="block mt-1 text-[13px] text-fg-2 tabular-nums">{gradeOf(record)} · {fmtNum(record.gradePoint, 2)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </SemesterBlock>
        );
      })}
    </div>
  );
}

/** Passed ECTS against the whole plan on a track. */
function PlanProgress({ courses }: { courses: CurriculumCourse[] }) {
  const progress = planProgress(courses);
  const share = progress.total > 0 ? Math.round((progress.passed / progress.total) * 100) : 0;
  return (
    <div className="mb-10">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-display font-medium text-[28px] tracking-[-0.01em] tabular-nums">{fmtNum(progress.passed)} of {fmtNum(progress.total)} ECTS</span>
        <span className="text-sm text-fg-2 tabular-nums">{share}% passed</span>
      </div>
      <div className="relative mt-3 h-1 bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={share} aria-label="Study plan passed">
        <div className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${share}%` }} />
      </div>
    </div>
  );
}

/** The study plan: progress in ECTS, what is left by semester, passed courses folded away; shared with the advisor. */
export function StudyPlan({ courses }: { courses: CurriculumCourse[] }) {
  const semesters = bySemester(courses);
  return (
    <div className="fade-in">
      <PlanProgress courses={courses} />
      {semesters.map(({ semester, items }) => {
        const left = items.filter(c => !c.passed);
        const passed = items.filter(c => c.passed);
        return (
          <SemesterBlock key={semester ?? 'other'} semester={semester} aside={left.length === 0 ? 'all passed' : `${left.length} left`}>
            {left.length > 0 && (
              <>
                <table className="hidden md:table w-full border-collapse table-fixed">
                  <thead><tr>{PLAN_HEADERS.map((head, i) => <th key={head} className={cn(HEAD, PLAN_WIDTHS[i])}>{head}</th>)}</tr></thead>
                  <tbody>
                    {left.map((course, i) => (
                      <tr key={`${course.courseCode}-${i}`} className="border-b border-line">
                        <td className="py-3.5 pr-5 font-mono text-[13px] text-fg-2 whitespace-nowrap">{course.courseCode}</td>
                        <td className="py-3.5 pr-5 font-medium">{course.courseName || '—'}</td>
                        <td className="py-3.5 pr-5 tabular-nums">{fmtNum(course.ects)}</td>
                        <td className="py-3.5 pr-5 text-fg-2">{[course.courseType, course.electiveGroup].filter(Boolean).join(' · ') || '—'}</td>
                        <td className="py-3.5 text-fg-2">{course.status || 'Not passed yet'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ul className="md:hidden m-0 p-0 list-none">
                  {left.map((course, i) => (
                    <li key={`${course.courseCode}-${i}`} className="py-3.5 border-b border-line">
                      <span className="block font-medium">{course.courseName || course.courseCode}</span>
                      <span className="block text-[13px] text-fg-2">
                        <span className="font-mono">{course.courseCode}</span>
                        {' · '}{[`${fmtNum(course.ects)} ECTS`, course.courseType, course.status || 'Not passed yet'].filter(Boolean).join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {passed.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-fg-2 w-fit rounded-[2px] hover:text-fg">
                  {passed.length} passed {passed.length === 1 ? 'course' : 'courses'}
                </summary>
                <ul className="m-0 mt-2 p-0 list-none text-sm text-fg-2">
                  {passed.map((course, i) => (
                    <li key={`${course.courseCode}-${i}`} className="py-1.5">
                      <span className="font-mono text-[13px]">{course.courseCode}</span> · {course.courseName || '—'} · {fmtNum(course.ects)} ECTS
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </SemesterBlock>
        );
      })}
      <p className="m-0 mt-6 text-[13px] text-fg-3">“Not passed yet” includes courses planned for future semesters.</p>
    </div>
  );
}

const RECORD_TABS = ['Transcript', 'Study plan'];

/** The answer of the page from whatever has arrived: the GPA, then credits and plan progress. */
function RecordAnswer({ transcript, plan }: { transcript: TranscriptRecord[]; plan: CurriculumCourse[] }) {
  const gpa = gpaOf(transcript);
  const progress = planProgress(plan);
  const facts = [
    transcript.length > 0 ? `${fmtNum(creditsOf(transcript))} credits earned` : null,
    progress.total > 0 ? `${fmtNum(progress.passed)} of ${fmtNum(progress.total)} ECTS of the study plan passed` : null,
  ].filter(Boolean);
  return (
    <div data-tour="record" className="mb-10">
      <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.01em] text-balance">
        {gpa != null ? <>Your GPA is <span className="text-accent">{fmtGpa(gpa)}</span>.</> : 'Your record from SDU.'}
      </h1>
      {facts.length > 0 && <p className="m-0 mt-3 text-[17px] text-fg-2">{facts.join(' · ')}.</p>}
    </div>
  );
}

function RecordSkeleton({ label, headers }: { label: string; headers: string[] }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-6 w-40 mb-3" />
      <TableSkeleton headers={headers} rows={5} />
    </div>
  );
}

/** Record (UX_REDESIGN §3.4): the transcript and the study plan; the tab is in the URL. */
export function StudentRecord() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'plan' ? 'Study plan' : 'Transcript';
  const setTab = (next: string) => setParams(next === 'Study plan' ? { tab: 'plan' } : {}, { replace: true });
  const transcript = useLoad(() => studentService.getTranscript(), [], { cacheAs: 'student-transcript' });
  const curriculum = useLoad(() => studentService.getCurriculum(), [], { cacheAs: 'student-curriculum' });
  const isTranscript = tab === 'Transcript';
  const active = isTranscript ? transcript : curriculum;

  const reloadAll = () => {
    transcript.reload();
    curriculum.reload();
  };
  const sdu = useSduStatus(reloadAll);
  const manual = useManualSync(reloadAll);
  const isPending = sduPending(sdu) || manual.syncing;
  const items = active.data?.items || [];
  const dataset = isTranscript ? 'transcript' : 'curriculum';
  const what = isTranscript ? 'your transcript' : 'your study plan';
  const headers = isTranscript ? TRANSCRIPT_HEADERS : PLAN_HEADERS;

  let body;
  if (active.loading && !active.data) {
    body = <RecordSkeleton label={`Loading ${what}...`} headers={headers} />;
  } else if (active.error) {
    body = <ErrorBox message={active.error} onRetry={active.reload} />;
  } else if (items.length === 0 && isPending) {
    body = <RecordSkeleton label={`Loading ${what} from SDU...`} headers={headers} />;
  } else if (items.length === 0 && sduFailed(sdu, dataset)) {
    body = <SduUnavailable what={what} onRetry={sduUsable(sdu) ? manual.run : undefined} busy={manual.syncing} />;
  } else if (items.length === 0 && !sduDatasetReady(sdu, dataset)) {
    body = <SduNotReady />;
  } else if (isTranscript) {
    body = <TranscriptTable items={transcript.data?.items || []} />;
  } else if (items.length === 0) {
    body = <EmptyState title="No study plan" description="SDU returned no courses for your curriculum." />;
  } else {
    body = <StudyPlan courses={curriculum.data?.items || []} />;
  }

  const hasAnswer = Boolean(transcript.data?.items.length || curriculum.data?.items.length);
  return (
    <div>
      <TopLine status={needsSduSignIn(sdu) ? null : <SduState status={sdu ?? null} />}>Record</TopLine>
      <SduConnectionBanner status={sdu} />
      {sdu && !needsSduSignIn(sdu) && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}
      {hasAnswer
        ? <RecordAnswer transcript={transcript.data?.items ?? []} plan={curriculum.data?.items ?? []} />
        : <h1 className="m-0 mb-10 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.01em]">Record</h1>}
      <Tabs tabs={RECORD_TABS} active={tab} onChange={setTab} />
      {/* Over a list the tab names it for screen readers too, so its semester headings sit under a level-2 heading */}
      {!active.error && items.length > 0 && <h2 className="sr-only">{tab}</h2>}
      {body}
    </div>
  );
}

export default StudentRecord;
