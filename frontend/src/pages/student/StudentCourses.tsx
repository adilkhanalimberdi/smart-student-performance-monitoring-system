import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PageHeader, RiskIndicator, Table, TR, TD, CellLink, EmptyState, Select, FetchedAt, ErrorBox, FirstSyncNotice,
  SduUnavailable, SduConnectionBanner, SduSyncSummary, SduNotReady, Skeleton, TableSkeleton, LimitBar,
} from '../../components';
import type { ApiRiskLevel, Grade, Period } from '../../types';
import { studentService } from '../../service';
import {
  useLoad, useManualSync, useSduStatus, fmtNum, termLabel, sduPending, sduFailed, sduDatasetReady, sduUsable,
} from '../../utils';
import { cn } from '../../utils/cn';
import { fmtPercent, riskLevelText } from '../../utils/format';
import { courseUrl } from '../../routes';
import { absenceStatus, courseRiskKey, mergeCourses, sortCourses, type CourseRow } from '../../utils/courses';
import { toRiskLevel } from '../../utils/role';

const HEADERS = ['Course', 'Grade', 'Absences', 'Credits', 'Risk'];
const DEFAULT_WARN = 15;
const DEFAULT_CRIT = 25;

function RiskDot({ level }: { level: ApiRiskLevel | undefined }) {
  const color = level === 'HIGH' ? 'bg-risk-high' : level === 'MEDIUM' ? 'bg-risk-medium' : 'bg-risk-low';
  return <span role="img" aria-label={riskLevelText(level)} className={cn('w-2 h-2 rounded-full shrink-0', color)} />;
}

function MaybeLink({ to, className, children }: { to?: string; className: string; children: React.ReactNode }) {
  if (!to) return <div className={className}>{children}</div>;
  return (
    <Link to={to} className={cn(className, 'hover:bg-row-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent')}>
      {children}
    </Link>
  );
}

/** Current grade, or the final one once SDU issued it, with the letter. */
function gradeText(grade: Grade | undefined): { main: string; note?: string } {
  if (!grade) return { main: '—' };
  const letter = grade.letterGrade || grade.pfGrade;
  if (grade.finGrade != null) return { main: fmtNum(grade.finGrade, 1), note: letter ? `final · ${letter}` : 'final' };
  if (grade.grade != null) return { main: fmtNum(grade.grade, 1), note: letter || 'in progress' };
  return { main: '—', note: letter || undefined };
}

function AbsenceCell({ row, warn, crit }: { row: CourseRow; warn: number; crit: number }) {
  const percent = row.absence?.absencePercent;
  if (percent == null) return <span className="text-fg-subtle">—</span>;
  const status = absenceStatus(Number(percent), warn, crit);
  return (
    <div className="flex items-center gap-2.5 min-w-[180px]">
      <span className="w-9 text-right text-sm tabular-nums text-fg">{fmtPercent(percent)}</span>
      <LimitBar value={Number(percent)} warn={warn} crit={crit} className="w-20 shrink-0" />
      <span className={cn('text-xs whitespace-nowrap', status.className)}>{status.label}</span>
    </div>
  );
}

/** The courses table; `courseLink` makes rows links (advisors have no course pages yet, D11). */
export function CoursesTable({ rows, warn, crit, isAllTerms, courseLink, riskByCourse }: {
  rows: CourseRow[]; warn: number; crit: number; isAllTerms: boolean; courseLink?: (row: CourseRow) => string;
  /** This term's course risk; rows of other terms show a dash. */
  riskByCourse?: Map<string, ApiRiskLevel>;
}) {
  if (rows.length === 0) {
    return <EmptyState title="No courses for this term" description="SDU has not returned any grades or absences for this term." />;
  }
  const itemClass = 'block py-3 px-1 no-underline text-fg';
  return (
    <>
      {/* Phones: one two-line item per course */}
      <ul className="md:hidden m-0 p-0 list-none divide-y divide-border border-y border-border fade-in">
        {rows.map(row => {
          const grade = gradeText(row.grade);
          const percent = row.absence?.absencePercent;
          return (
            <li key={`${row.year}-${row.term}-${row.lesson}`}>
              <MaybeLink to={courseLink?.(row)} className={itemClass}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium flex items-center gap-2">
                    {riskByCourse?.has(courseRiskKey(row.lesson)) && <RiskDot level={riskByCourse.get(courseRiskKey(row.lesson))} />}
                    {row.lesson}
                  </span>
                  <span className="text-sm tabular-nums">{grade.main}</span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-fg-muted">
                  {isAllTerms && <span>{termLabel(row.year, row.term)} ·</span>}
                  {percent != null ? (
                    <>
                      <span className="tabular-nums">{fmtPercent(percent)} missed</span>
                      <LimitBar value={Number(percent)} warn={warn} crit={crit} className="w-16" />
                      <span className={absenceStatus(Number(percent), warn, crit).className}>{absenceStatus(Number(percent), warn, crit).label}</span>
                    </>
                  ) : <span>No absence data</span>}
                </div>
              </MaybeLink>
            </li>
          );
        })}
      </ul>

      <div className="hidden md:block">
        <Table headers={HEADERS} className="fade-in">
          {rows.map(row => {
            const grade = gradeText(row.grade);
            return (
              <TR key={`${row.year}-${row.term}-${row.lesson}`}>
                <TD>
                  {courseLink ? <CellLink to={courseLink(row)}>{row.lesson}</CellLink> : <span className="font-medium text-fg">{row.lesson}</span>}
                  {isAllTerms && <div className="text-xs text-fg-muted">{termLabel(row.year, row.term)}</div>}
                </TD>
                <TD>
                  <span className="text-sm tabular-nums text-fg">{grade.main}</span>
                  {grade.note && <span className="ml-1.5 text-xs text-fg-muted">{grade.note}</span>}
                </TD>
                <TD><AbsenceCell row={row} warn={warn} crit={crit} /></TD>
                <TD muted>{fmtNum(row.grade?.credits)}</TD>
                <TD>
                  {riskByCourse?.has(courseRiskKey(row.lesson))
                    ? <RiskIndicator level={toRiskLevel(riskByCourse.get(courseRiskKey(row.lesson)))} />
                    : <span className="text-fg-subtle">—</span>}
                </TD>
              </TR>
            );
          })}
        </Table>
      </div>
    </>
  );
}

/** Courses (UX_REDESIGN §3.2): grades and absences with the limit in one place; replaces Absence limits. */
export function StudentCourses() {
  const periods = useLoad(() => studentService.getPeriods());
  const limits = useLoad(() => studentService.getAbsenceLimits());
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

  const data = useLoad(
    () => Promise.all([studentService.getGrades(period), studentService.getAbsences(period)]),
    [period?.year, period?.term]
  );
  // This term's course risk is calculated on the server from grades and absences; Home reads it from here too
  const dashboard = useLoad(() => studentService.getDashboard());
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
    body = <div className="border border-border rounded-[3px] bg-surface"><TableSkeleton headers={HEADERS} rows={6} label="Loading courses..." /></div>;
  } else if (data.error || periods.error) {
    body = <ErrorBox message={data.error || periods.error || 'Could not load terms'} onRetry={reloadAll} />;
  } else if (rows.length === 0 && isPending) {
    body = <div className="border border-border rounded-[3px] bg-surface"><TableSkeleton headers={HEADERS} rows={6} label="Loading courses from SDU..." /></div>;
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

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Grades and absences from SDU, with how close each course is to the absence limit"
        actions={<FetchedAt value={data.data?.[0].fetchedAt} pending={sdu?.syncing || manual.syncing} />}
      />

      <SduConnectionBanner status={sdu} />
      {sdu && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}

      <div className="max-w-[240px] mb-4">
        {hasNoTerms && (isPending || (periods.loading && !periods.data)) ? (
          <div aria-hidden>
            <div className="text-xs font-medium text-fg-muted mb-1">Term</div>
            <Skeleton className="h-[30px] w-full" />
          </div>
        ) : (
          <Select label="Term" value={value || options[0]?.value} onChange={setSelected} options={options} />
        )}
      </div>

      {body}
      <p className="text-[11px] text-fg-subtle mt-3">
        Absences: share of classes missed. A warning starts at {fmtPercent(warn)}, the limit is {fmtPercent(crit)}.
      </p>
    </div>
  );
}

export default StudentCourses;
