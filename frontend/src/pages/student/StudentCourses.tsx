import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RiskIndicator, EmptyState, Select, ErrorBox, FirstSyncNotice, SduUnavailable, SduConnectionBanner,
  SduSyncSummary, SduNotReady, Skeleton, TableSkeleton, LimitTrack, TopLine, SduState,
} from '../../components';
import type { ApiRiskLevel, Grade, Period } from '../../types';
import { studentService } from '../../service';
import {
  useLoad, useManualSync, useSduStatus, fmtNum, termLabel, sduPending, sduFailed, sduDatasetReady, sduUsable, FROM_APP,
  needsSduSignIn,
} from '../../utils';
import { fmtGrade, fmtPercent } from '../../utils/format';
import { courseUrl } from '../../routes';
import { courseRiskKey, mergeCourses, sortCourses, type CourseRow } from '../../utils/courses';
import { toRiskLevel } from '../../utils/role';
import { ROW_LINK, ROW_LINK_ANCHOR } from '../../utils/rowLink';

const HEADERS = ['Course', 'Grade', 'Absences', 'Credits', 'Course risk'];
const DEFAULT_WARN = 15;
const DEFAULT_CRIT = 25;
const HEAD_CLASS = 'py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line';

/** Current grade, or the final one once SDU issued it, with the letter. */
function gradeText(grade: Grade | undefined): { main: string; note?: string } {
  if (!grade) return { main: '—', note: 'no grade yet' };
  const letter = grade.letterGrade || grade.pfGrade;
  const isInProgress = !letter || letter.toUpperCase() === 'IP';
  if (grade.finGrade != null) return { main: fmtGrade(grade.finGrade), note: letter ? `final · ${letter}` : 'final' };
  if (grade.grade != null) return { main: fmtGrade(grade.grade), note: isInProgress ? 'in progress' : letter };
  return { main: '—', note: isInProgress ? 'no grade yet' : letter };
}

function GradeCell({ grade }: { grade: Grade | undefined }) {
  const text = gradeText(grade);
  // Nothing to show yet: the words alone, not a dash next to them
  if (text.main === '—' && text.note === 'no grade yet') return <span className="text-[13px] text-fg-3 whitespace-nowrap">no grade yet</span>;
  return (
    <span className="whitespace-nowrap">
      <span className="font-display font-medium text-[22px] leading-none">{text.main}</span>
      {text.note && <span className="ml-1.5 text-xs text-fg-3">{text.note}</span>}
    </span>
  );
}

/** The courses table, for the student and for their advisor: a table on wide screens, a list on phones. */
export function CoursesTable({ rows, warn, crit, isAllTerms, courseLink, riskByCourse }: {
  rows: CourseRow[]; warn: number; crit: number; isAllTerms: boolean; courseLink: (row: CourseRow) => string;
  /** This term's course risk; rows of other terms show a dash. */
  riskByCourse?: Map<string, ApiRiskLevel>;
}) {
  if (rows.length === 0) {
    return <EmptyState title="No courses for this term" description="SDU has not returned any grades or absences for this term." />;
  }
  const riskOf = (row: CourseRow) => riskByCourse?.get(courseRiskKey(row.lesson));
  return (
    <>
      {/* Phones: one item per course */}
      <ul className="md:hidden m-0 p-0 list-none fade-in">
        {rows.map(row => {
          const risk = riskOf(row);
          return (
            <li key={`${row.year}-${row.term}-${row.lesson}`} className="border-b border-line">
              <Link to={courseLink(row)} state={FROM_APP} className="block -mx-2 px-2 py-4 no-underline text-fg hover:bg-soft transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{row.lesson}</span>
                    {isAllTerms && <span className="block text-[13px] text-fg-2">{termLabel(row.year, row.term)}</span>}
                  </span>
                  {risk && <RiskIndicator level={toRiskLevel(risk)} className="text-[13px] shrink-0" />}
                </div>
                <div className="mt-2.5 grid grid-cols-[auto_1fr] items-center gap-x-5">
                  <GradeCell grade={row.grade} />
                  <LimitTrack value={row.absence?.absencePercent} warn={warn} crit={crit} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <table className="hidden md:table w-full border-collapse fade-in">
        <thead>
          <tr>{HEADERS.map(head => <th key={head} className={HEAD_CLASS}>{head}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const risk = riskOf(row);
            return (
              <tr key={`${row.year}-${row.term}-${row.lesson}`} className={ROW_LINK}>
                <td className="py-4 pr-5">
                  <Link to={courseLink(row)} state={FROM_APP} className={ROW_LINK_ANCHOR}>{row.lesson}</Link>
                  {isAllTerms && <div className="text-[13px] text-fg-2">{termLabel(row.year, row.term)}</div>}
                </td>
                <td className="py-4 pr-5"><GradeCell grade={row.grade} /></td>
                <td className="py-4 pr-5"><LimitTrack value={row.absence?.absencePercent} warn={warn} crit={crit} /></td>
                <td className="py-4 pr-5 tabular-nums">{fmtNum(row.grade?.credits)}</td>
                <td className="py-4">{risk ? <RiskIndicator level={toRiskLevel(risk)} /> : <span className="text-fg-3">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

/** Courses (UX_REDESIGN §3.2): grades and absences with the limit in one place; replaces Absence limits. */
export function StudentCourses() {
  const periods = useLoad(() => studentService.getPeriods(), [], { cacheAs: 'student-periods' });
  const limits = useLoad(() => studentService.getAbsenceLimits(), [], { cacheAs: 'student-absence-limits' });
  const [selected, setSelected] = useState<string>('');

  const latest = periods.data?.[0];
  const value = selected || (latest ? `${latest.year}-${latest.term}` : '');
  const period: Period | undefined = useMemo(() => {
    if (!value || value === 'all') return undefined;
    const [year, term] = value.split('-').map(Number);
    return { year, term };
  }, [value]);
  const isAllTerms = value === 'all';
  const isCurrentTerm = Boolean(period && latest && period.year === latest.year && period.term === latest.term);

  // Wait for the terms: loading before the term is known fetched another term's list and flashed it for a moment
  const data = useLoad(
    () => Promise.all([studentService.getGrades(period), studentService.getAbsences(period)]),
    [period?.year, period?.term],
    { isEnabled: Boolean(periods.data || periods.error), cacheAs: 'student-courses' }
  );
  // This term's course risk is calculated on the server from grades and absences; Home reads it from here too
  const dashboard = useLoad(() => studentService.getDashboard(), [], { cacheAs: 'student-dashboard' });
  const riskByCourse = useMemo(
    () => new Map((dashboard.data?.courses ?? []).map(course => [courseRiskKey(course.lesson), course.riskLevel] as const)),
    [dashboard.data]
  );

  const reloadAll = () => {
    periods.reload();
    data.reload();
  };
  const sdu = useSduStatus(reloadAll);
  const manual = useManualSync(reloadAll);
  const isPending = sduPending(sdu) || manual.syncing;
  const warn = limits.data?.warnPercent ?? DEFAULT_WARN;
  const crit = limits.data?.criticalPercent ?? DEFAULT_CRIT;

  const options = [
    ...(periods.data || []).map(p => ({ value: `${p.year}-${p.term}`, label: termLabel(p.year, p.term) })),
    { value: 'all', label: 'All terms' },
  ];
  const hasNoTerms = (periods.data || []).length === 0;
  const rows = data.data ? sortCourses(mergeCourses(data.data[0].items, data.data[1].items), isCurrentTerm, isCurrentTerm ? riskByCourse : undefined) : [];

  let body;
  if ((data.loading && !data.data) || (periods.loading && !periods.data)) {
    body = <TableSkeleton headers={HEADERS} rows={6} label="Loading courses..." />;
  } else if (data.error || periods.error) {
    body = <ErrorBox message={data.error || periods.error || 'Could not load terms'} onRetry={reloadAll} />;
  } else if (rows.length === 0 && isPending) {
    body = <TableSkeleton headers={HEADERS} rows={6} label="Loading courses from SDU..." />;
  } else if (rows.length === 0 && sduFailed(sdu, 'grades', 'attendance')) {
    body = <SduUnavailable what="grades and absences" onRetry={sduUsable(sdu) ? manual.run : undefined} busy={manual.syncing} />;
  } else if (rows.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')) {
    body = <SduNotReady />;
  } else {
    body = (
      <CoursesTable
        rows={rows}
        warn={warn}
        crit={crit}
        isAllTerms={isAllTerms}
        courseLink={row => courseUrl({ lesson: row.lesson, year: row.year, term: row.term })}
        riskByCourse={isCurrentTerm ? riskByCourse : undefined}
      />
    );
  }

  const atRisk = isCurrentTerm ? rows.filter(row => {
    const level = riskByCourse.get(courseRiskKey(row.lesson));
    return level === 'HIGH' || level === 'MEDIUM';
  }).length : 0;
  const headline = !data.data || rows.length === 0
    ? 'Courses'
    : isCurrentTerm
      ? atRisk === 0 ? `${rows.length} courses this term, none at risk.` : `${rows.length} courses this term, ${atRisk} need attention.`
      : isAllTerms ? `${rows.length} courses over all terms.` : `${rows.length} courses that term.`;

  return (
    <div>
      <TopLine status={needsSduSignIn(sdu) ? null : <SduState status={sdu ?? null} />}>Courses</TopLine>

      <SduConnectionBanner status={sdu} />
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 mb-8">
        <div className="min-w-0">
          <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.08] tracking-[-0.03em] text-balance">{headline}</h1>
          <p className="m-0 mt-2 text-fg-2 max-w-[640px]">Grades and absences from SDU, with how close each course is to the absence limit.</p>
        </div>
        <div className="w-full sm:w-[240px]">
          {hasNoTerms && (isPending || (periods.loading && !periods.data)) ? (
            <div aria-hidden>
              <div className="text-[13px] font-medium text-fg-2 mb-1.5">Term</div>
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <Select label="Term" value={value || options[0]?.value} onChange={setSelected} options={options} />
          )}
        </div>
      </div>

      {/* The banner above already says what to do when SDU needs a sign-in */}
      {sdu && !needsSduSignIn(sdu) && <SduSyncSummary status={sdu} />}
      {body}
      <p className="m-0 mt-3 text-[13px] text-fg-3">
        Absences are the share of classes missed. Thin mark: warning at {fmtPercent(warn)}. Thick mark: the limit at {fmtPercent(crit)}.
      </p>
    </div>
  );
}

export default StudentCourses;
