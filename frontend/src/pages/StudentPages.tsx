import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ChevronRight, Sparkles, TrendingUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  Btn, PageHeader, RiskIndicator, Tabs, Table, TR, TD, LinkRow, CellLink, Divider, EmptyState, Select,
  FetchedAt, LoadingBox, ErrorBox, FirstSyncNotice, SduUnavailable,
  SduConnectionBanner, SduSyncSummary, SduNotReady, RefreshButton,
  Skeleton, TableSkeleton, StatsSkeleton, ListSkeleton, AiPrivacyNote, Pagination,
} from '../components';
import type {
  Period, StudentDashboard as Dashboard, Grade, Absence,
  AcademicAlert, AlertQuery, CourseRef, Page, CourseStatus, RiskDriver, RiskPoint, SduStatus, TranscriptRecord,
} from '../types';
import { alertService, studentService } from '../service';
import {
  toRiskLevel, useLoad, useManualSync, useSduStatus, fmtNum, fmtDate, fmtDateTime, termLabel, sduPending, sduFailed, sduDatasetReady, sduUsable, riskDataAsOf, useListParams, usePageInRange,
} from '../utils';
import { cn } from '../utils/cn';
import { courseUrl, paths } from '../routes';

const riskCopy = {
  low: 'Your grades and absences are within acceptable ranges. Keep it up.',
  medium: 'Some courses need attention: check your absences and current grades.',
  high: 'You are at risk in one or more courses. Talk to your advisor soon.',
};

// ---- Building blocks shared with the advisor's student view ----

const STAT_LABELS = ['Risk Status', 'Cumulative GPA', 'Credits Earned'];
const COURSE_HEADERS = ['Course', 'Grade', 'Letter', 'Credits', 'Absences', 'Risk'];
const GRADE_HEADERS = ['Course', 'Term', 'Grade', 'Letter', 'Final', 'Credits', 'ECTS', 'Absences'];

function StatLabel({ children }: { children: string }) {
  return <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">{children}</div>;
}

function StatPlaceholder() {
  return (
    <>
      <Skeleton className="h-7 w-20 mb-2.5 mt-1" />
      <Skeleton className="h-2.5 w-36 max-w-full" />
    </>
  );
}

/**
 * Risk, GPA and credits. A value SDU has not delivered yet is shown as a placeholder while a sync runs and as
 * "—" afterwards, never as a made-up 0.
 */
export function RiskAndGpa({ dashboard }: { dashboard: Dashboard }) {
  const { student } = dashboard;
  const pending = sduPending(dashboard.sdu);
  const level = toRiskLevel(student.riskLevel);
  const hasTranscript = student.totalCredits != null;
  // The risk score needs this term's grades or absences, or at least the transcript
  const riskKnown = student.riskScore != null && (dashboard.sdu.riskUpToDate || dashboard.sdu.lastSuccessAt || dashboard.riskHistory.length > 0);
  const transcriptFailed = sduFailed(dashboard.sdu, 'transcript');
  // The age of the data, not of the calculation: a formula change recalculates old data too. Without SDU data
  // (the demo student) the calculation time is all there is; risk history is oldest first.
  const riskDataDate = riskDataAsOf(dashboard.sdu)
    || dashboard.sdu.lastSuccessAt
    || student.riskComputedAt
    || dashboard.riskHistory[dashboard.riskHistory.length - 1]?.computedAt;

  return (
    <>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-border rounded-[3px] mb-6 bg-surface">
      <div className="p-5 sm:px-6 border-b sm:border-b-0 sm:border-r border-border">
        <StatLabel>Risk Status</StatLabel>
        {riskKnown ? (
          <div className="fade-in">
            <div className="flex items-center gap-3 mb-1.5">
              <RiskIndicator level={level} />
              <span className="text-xs text-fg-muted">score {fmtNum(student.riskScore)}/100</span>
            </div>
            <div className="text-xs text-fg-muted">{dashboard.sdu.riskUpToDate ? riskCopy[level] : `Based on data from ${fmtDateTime(riskDataDate)}`}</div>
          </div>
        ) : pending ? <StatPlaceholder /> : (
          <>
            <div className="text-[28px] font-semibold mb-1 text-fg-subtle">—</div>
            <div className="text-xs text-fg-muted">Not enough data from SDU to assess risk yet.</div>
          </>
        )}
      </div>
      <div className="p-5 sm:px-6 border-b sm:border-b-0 sm:border-r border-border">
        <StatLabel>Cumulative GPA</StatLabel>
        {student.cumulativeGpa != null ? (
          <div className="fade-in">
            <div className="text-[28px] font-semibold mb-1 text-fg">{fmtNum(student.cumulativeGpa, 2)}</div>
            <div className="text-xs text-fg-muted">From your SDU transcript</div>
          </div>
        ) : pending ? <StatPlaceholder /> : (
          <>
            <div className="text-[28px] font-semibold mb-1 text-fg-subtle">—</div>
            <div className="text-xs text-fg-muted">
              {transcriptFailed ? 'SDU did not return the transcript' : sduDatasetReady(dashboard.sdu, 'transcript') ? 'No graded courses in the transcript yet' : 'Transcript has not synced yet'}
            </div>
          </>
        )}
      </div>
      <div className="p-5 sm:px-6">
        <StatLabel>Credits Earned</StatLabel>
        {hasTranscript ? (
          <div className="fade-in">
            <div className="text-[28px] font-semibold mb-1 text-fg">{student.totalCredits}</div>
            <div className="text-xs text-fg-muted">
              {student.totalEcts != null ? `${student.totalEcts} ECTS` : 'ECTS not available'}
            </div>
          </div>
        ) : pending ? <StatPlaceholder /> : (
          <>
            <div className="text-[28px] font-semibold mb-1 text-fg-subtle">—</div>
            <div className="text-xs text-fg-muted">
              {transcriptFailed ? 'SDU did not return the transcript' : sduDatasetReady(dashboard.sdu, 'transcript') ? 'No earned credits in the transcript yet' : 'Transcript has not synced yet'}
            </div>
          </>
        )}
      </div>
    </div>
    {riskKnown && <RiskDrivers drivers={dashboard.riskDrivers ?? []} />}
    </>
  );
}

const DRIVER_LABEL: Record<RiskDriver['metric'], string> = {
  ABSENCE: 'Absences',
  CURRENT_GRADE: 'Current grades',
  GPA: 'Cumulative GPA',
};

function driverDetail(d: RiskDriver): string {
  switch (d.metric) {
    case 'ABSENCE':
      return `${d.course}: ${fmtNum(d.courseValue)}% of classes missed (warning at ${fmtNum(d.warn)}%, critical at ${fmtNum(d.crit)}%)`;
    case 'CURRENT_GRADE':
      return `Average ${fmtNum(d.value, 1)} this term; lowest is ${d.course} with ${fmtNum(d.courseValue)} (warning below ${fmtNum(d.warn)}, critical below ${fmtNum(d.crit)})`;
    default:
      return `${fmtNum(d.value, 2)} (warning below ${fmtNum(d.warn, 2)}, critical below ${fmtNum(d.crit, 2)})`;
  }
}

function driverHeadline(top: RiskDriver | undefined): string {
  if (!top || top.level === 'LOW') return 'Nothing is pulling the risk up right now.';
  if (top.metric === 'ABSENCE') return `Most of the risk comes from absences in ${top.course}.`;
  if (top.metric === 'CURRENT_GRADE') return `Most of the risk comes from current grades, lowest in ${top.course}.`;
  return 'Most of the risk comes from the cumulative GPA.';
}

/** What the risk score is made of (US15): one row per formula part, largest first, with the course behind it. */
export function RiskDrivers({ drivers }: { drivers: RiskDriver[] }) {
  if (drivers.length === 0) return null;
  return (
    <div className="mb-6 border border-border rounded-[3px] bg-surface p-5 sm:px-6 fade-in">
      <StatLabel>What Affects the Risk</StatLabel>
      <div className="text-sm text-fg mb-3">{driverHeadline(drivers[0])}</div>
      <div className="flex flex-col gap-3">
        {drivers.map(d => (
          <div key={d.metric}>
            <div className="flex items-center justify-between gap-3 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <RiskIndicator level={toRiskLevel(d.level)} />
                <span className="text-xs font-medium text-fg">{DRIVER_LABEL[d.metric]}</span>
              </div>
              <span className="text-xs text-fg-muted shrink-0">+{fmtNum(d.points, 1)} pts</span>
            </div>
            <div className="h-1 rounded-full bg-border overflow-hidden mb-1">
              <div
                className={cn('h-full', d.level === 'HIGH' ? 'bg-risk-high' : d.level === 'MEDIUM' ? 'bg-risk-medium' : 'bg-risk-low')}
                style={{ width: `${Math.min(100, Math.max(0, Number(d.points)))}%` }}
              />
            </div>
            <div className="text-xs text-fg-muted">{driverDetail(d)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RiskTrend({ points, pending }: { points: RiskPoint[]; pending?: boolean }) {
  const data = points.map(p => ({ when: fmtDateTime(p.computedAt), score: Number(p.score) }));
  return (
    <div className="mb-6">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3 flex items-center gap-1.5">
        <TrendingUp size={12} /> Risk Score Trend
      </div>
      {data.length === 0 && pending ? (
        <Skeleton className="h-[100px] w-full" />
      ) : data.length < 2 ? (
        <div className="h-[100px] border border-border rounded-[3px] bg-surface flex items-center justify-center text-xs text-fg-muted">
          The trend records changes in your risk score or risk level.
        </div>
      ) : (
        <div className="h-[140px] border border-border rounded-[3px] bg-surface pt-3 px-2 pb-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="when" tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} tickCount={3} />
              <Tooltip content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="bg-surface border border-border rounded-[2px] p-2 text-xs shadow-sm">
                      {label && <div className="font-medium text-fg mb-0.5">{label}</div>}
                      <div className="text-accent font-medium">Risk {payload[0].value}</div>
                    </div>
                  );
                }
                return null;
              }} />
              <Line type="monotone" dataKey="score" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3, fill: 'var(--accent)' }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function AbsenceValue({ value }: { value: number | null }) {
  if (value === null || value === undefined) return <span className="text-fg-subtle">—</span>;
  return <span className="font-medium text-fg">{fmtNum(value, 0)}%</span>;
}

export function CurrentCourses({ courses, period, fetchedAt, sdu, onRetry, retrying, courseLink }: {
  courses: CourseStatus[];
  period: Period | null;
  fetchedAt: string | null;
  sdu?: SduStatus;
  onRetry?: () => void;
  retrying?: boolean;
  /** URL of a course page; without it the rows are not links (advisors have no course pages yet). */
  courseLink?: (ref: CourseRef) => string;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-baseline justify-between mb-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Current Courses{period ? ` · ${termLabel(period.year, period.term)}` : ''}
        </div>
        <FetchedAt value={fetchedAt} pending={sdu?.syncing} />
      </div>
      {courses.length === 0 && sduPending(sdu) ? (
        <div className="border border-border rounded-[3px] bg-surface">
          <TableSkeleton headers={COURSE_HEADERS} rows={5} label="Loading current courses from SDU..." />
        </div>
      ) : courses.length === 0 && sduFailed(sdu, 'grades', 'attendance') ? (
        <SduUnavailable what="grades and absences" onRetry={onRetry} busy={retrying} />
      ) : courses.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance') ? <SduNotReady /> : courses.length === 0 ? (
        <EmptyState
          title="No courses this term"
          description="SDU returned no grades or absences for the current term."
        />
      ) : (
        <Table headers={COURSE_HEADERS} className="fade-in">
          {courses.map(course => {
            const cells = (
              <>
                <TD mono>{fmtNum(course.grade, 1)}</TD>
                <TD muted>{course.letterGrade || '—'}</TD>
                <TD muted>{fmtNum(course.credits)}</TD>
                <TD><AbsenceValue value={course.absencePercent} /></TD>
                <TD>{course.grade == null && course.absencePercent == null ? '—' : <RiskIndicator level={toRiskLevel(course.riskLevel)} />}</TD>
              </>
            );
            const level = toRiskLevel(course.riskLevel);
            if (!courseLink) {
              return (
                <TR key={course.lesson} riskLevel={level}>
                  <TD><span className="font-medium text-fg">{course.lesson}</span></TD>
                  {cells}
                </TR>
              );
            }
            const to = courseLink({ lesson: course.lesson, year: period?.year, term: period?.term });
            return (
              <LinkRow key={course.lesson} to={to} riskLevel={level}>
                <TD><CellLink to={to}>{course.lesson}</CellLink></TD>
                {cells}
              </LinkRow>
            );
          })}
        </Table>
      )}
      <p className="text-[11px] text-fg-subtle mt-2">
        Absences show the share of classes missed in each course, as reported by SDU.
      </p>
    </div>
  );
}

/**
 * Alerts, newest first. Unread ones are marked; clicking an alert marks it read (and, for an advisor, opens the student).
 */
export function AlertList({ alerts, onOpenStudent }: { alerts: AcademicAlert[]; onOpenStudent?: (id: string) => void }) {
  const [readNow, setReadNow] = useState<Set<string>>(() => new Set());
  if (alerts.length === 0) {
    return <EmptyState title="No alerts" description="You will be notified here when something needs your attention." />;
  }
  const open = (alert: AcademicAlert) => {
    if (!alert.isRead && !readNow.has(alert.id)) {
      setReadNow(prev => new Set(prev).add(alert.id));
      alertService.markRead(alert.id).catch(() => { /* stays unread on the server; shown again next time */ });
    }
    if (onOpenStudent && alert.relatedStudentId) onOpenStudent(alert.relatedStudentId);
  };
  return (
    <div className="border border-border rounded-[3px] bg-surface divide-y divide-border">
      {alerts.map(alert => {
        const toStudent = onOpenStudent && alert.relatedStudentId;
        const unread = !alert.isRead && !readNow.has(alert.id);
        return (
          <div
            key={alert.id}
            role="button"
            tabIndex={0}
            onClick={() => open(alert)}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(alert); } }}
            className={cn(
              'flex items-start justify-between gap-3 px-4 py-3 border-l-[3px] cursor-pointer hover:bg-row-hover',
              alert.severity === 'CRITICAL' ? 'border-l-risk-high' : alert.severity === 'WARNING' ? 'border-l-risk-medium' : 'border-l-transparent',
              unread && 'bg-surface-muted'
            )}
          >
            <div>
              <div className={cn('text-[13px] text-fg flex items-center gap-1.5', unread ? 'font-semibold' : 'font-medium')}>
                {unread && <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-label="unread" />}
                {alert.title}
              </div>
              <div className="text-xs text-fg-muted mt-0.5">{alert.message}</div>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-fg-subtle whitespace-nowrap">
              {fmtDate(alert.createdAt)}
              {toStudent && <ChevronRight size={12} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- Student Dashboard ----

// Opening the dashboard refreshes data from SDU in the background when it is older than this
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

function DashboardSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading your dashboard...</span>
      <div className="mb-6">
        <Skeleton className="h-5 w-32 mb-2" />
        <Skeleton className="h-3 w-80 max-w-full" />
      </div>
      <StatsSkeleton labels={STAT_LABELS} />
      <div className="mb-3"><Skeleton className="h-2.5 w-40" /></div>
      <div className="border border-border rounded-[3px] bg-surface mb-6">
        <TableSkeleton headers={COURSE_HEADERS} rows={5} />
      </div>
      <div className="mb-3"><Skeleton className="h-2.5 w-32" /></div>
      <Skeleton className="h-[100px] w-full mb-6" />
      <ListSkeleton rows={3} />
    </div>
  );
}

export function StudentDashboard() {
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard());
  const manual = useManualSync(reload);
  const autoSynced = useRef(false);

  const sdu = data?.sdu;
  const syncIfStale = useEffectEvent(() => {
    if (!sdu || autoSynced.current) return;
    autoSynced.current = true;
    const lastSync = sdu.lastSuccessAt ? new Date(sdu.lastSuccessAt).getTime() : 0;
    if (sduUsable(sdu) && !sdu.syncing && Date.now() - lastSync > AUTO_SYNC_AFTER_MS) {
      void manual.run();
    }
  });
  useEffect(() => {
    if (!sdu) return;
    // Deferred so the dashboard renders first and the refresh runs outside the effect
    const timer = window.setTimeout(syncIfStale, 0);
    return () => window.clearTimeout(timer);
  }, [sdu]);

  const pending = sduPending(sdu) || manual.syncing;
  usePolling(reload, pending ? PENDING_POLL_MS : IDLE_POLL_MS);

  if (loading && !data) return <DashboardSkeleton />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const { student } = data;
  const status = data.sdu;
  const busy = manual.syncing || status.syncing;

  return (
    <div className="fade-in">
      <PageHeader
        title="Dashboard"
        description={[student.fullName, student.sduStudentId, student.program].filter(Boolean).join(' · ')}
        actions={sduUsable(status) ? (
          <div className="flex items-center gap-3">
            {manual.failed && !busy && <span className="text-[11px] text-fg-subtle">SDU did not answer, showing saved data</span>}
            <RefreshButton onClick={manual.run} busy={busy} />
          </div>
        ) : undefined}
      />

      <SduConnectionBanner status={status} />
      <SduSyncSummary status={status} />
      {status.connected && !status.lastSyncAt && <FirstSyncNotice />}

      <RiskAndGpa dashboard={data} />
      <Link
        to={`${paths.studentAssistant}?ask=${encodeURIComponent(`Why is my risk ${toRiskLevel(student.riskLevel)}, and what should I do this week?`)}`}
        className="inline-flex items-center gap-1.5 -mt-3 mb-6 text-xs text-accent no-underline hover:underline"
      >
        <Sparkles size={13} aria-hidden /> Ask the AI assistant about your risk
      </Link>
      <CurrentCourses
        courses={data.courses}
        period={data.currentPeriod}
        fetchedAt={data.fetchedAt}
        sdu={status}
        onRetry={sduUsable(status) ? manual.run : undefined}
        retrying={busy}
        courseLink={courseUrl}
      />
      <RiskTrend points={data.riskHistory} pending={sduPending(status)} />

      <div className="mb-6">
        <div className="flex items-baseline justify-between mb-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Recent Alerts</div>
          <Link to={paths.notifications} className="text-xs text-accent no-underline hover:underline">
            All alerts
          </Link>
        </div>
        <AlertList alerts={data.alerts} />
      </div>

      {/* At the end, so the main figures do not move down when it appears */}
      <AiPrivacyNote dismissible />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border text-[11px] text-fg-subtle">
        <span>
          SDU: <span className={cn('font-medium', status.connected ? 'text-risk-low' : 'text-risk-high')}>
            {status.connected ? 'connected' : 'not connected'}
          </span>
          {' · '}{status.syncing ? 'syncing now' : `last synced ${fmtDateTime(status.lastSuccessAt)}`}
        </span>
        <Link to={paths.settings} className="text-[11px] text-accent no-underline hover:underline">
          Manage in Settings
        </Link>
      </div>
    </div>
  );
}

// ---- Grades & Absences ----

function mergeGradesAndAbsences(grades: Grade[], absences: Absence[]) {
  const rows = new Map<string, { year: number; term: number; lesson: string; grade?: Grade; absence?: Absence }>();
  const key = (year: number, term: number, lesson: string) => `${year}|${term}|${lesson.trim().toLowerCase()}`;
  grades.forEach(g => rows.set(key(g.year, g.term, g.lesson), { year: g.year, term: g.term, lesson: g.lesson, grade: g }));
  absences.forEach(a => {
    const k = key(a.year, a.term, a.lesson);
    const row = rows.get(k);
    if (row) row.absence = a;
    else rows.set(k, { year: a.year, term: a.term, lesson: a.lesson, absence: a });
  });
  return [...rows.values()].sort((a, b) => b.year - a.year || b.term - a.term || a.lesson.localeCompare(b.lesson));
}

export function GradesTable({ grades, absences, courseLink }: {
  grades: Grade[]; absences: Absence[]; courseLink?: (ref: CourseRef) => string;
}) {
  const rows = mergeGradesAndAbsences(grades, absences);
  if (rows.length === 0) {
    return <EmptyState title="No grades for this term" description="SDU has not returned any grades or absences for this term." />;
  }
  return (
    <Table headers={GRADE_HEADERS} className="fade-in">
      {rows.map(row => {
        const key = `${row.year}-${row.term}-${row.lesson}`;
        const cells = (
          <>
            <TD muted>{termLabel(row.year, row.term)}</TD>
            <TD mono>{fmtNum(row.grade?.grade, 1)}</TD>
            <TD muted>{row.grade?.letterGrade || row.grade?.pfGrade || '—'}</TD>
            <TD mono>{fmtNum(row.grade?.finGrade, 1)}</TD>
            <TD muted>{fmtNum(row.grade?.credits)}</TD>
            <TD muted>{fmtNum(row.grade?.ects)}</TD>
            <TD><AbsenceValue value={row.absence?.absencePercent ?? null} /></TD>
          </>
        );
        if (!courseLink) {
          return (
            <TR key={key}>
              <TD><span className="font-medium text-fg">{row.lesson}</span></TD>
              {cells}
            </TR>
          );
        }
        const to = courseLink({ lesson: row.lesson, year: row.year, term: row.term });
        return (
          <LinkRow key={key} to={to}>
            <TD><CellLink to={to}>{row.lesson}</CellLink></TD>
            {cells}
          </LinkRow>
        );
      })}
    </Table>
  );
}

function GradesSkeleton({ label = 'Loading grades from SDU...' }: { label?: string }) {
  return (
    <div className="border border-border rounded-[3px] bg-surface">
      <TableSkeleton headers={GRADE_HEADERS} rows={6} label={label} />
    </div>
  );
}

export function StudentGrades() {
  const periods = useLoad(() => studentService.getPeriods());
  const [selected, setSelected] = useState<string>('');

  const period: Period | undefined = useMemo(() => {
    const list = periods.data || [];
    const value = selected || (list[0] ? `${list[0].year}-${list[0].term}` : '');
    if (!value || value === 'all') return undefined;
    const [year, term] = value.split('-').map(Number);
    return { year, term };
  }, [periods.data, selected]);

  const data = useLoad(
    () => Promise.all([studentService.getGrades(period), studentService.getAbsences(period)]),
    [period?.year, period?.term]
  );

  const reloadAll = () => {
    periods.reload();
    data.reload();
  };
  const sdu = useSduStatus(reloadAll);
  const manual = useManualSync(reloadAll);
  const pending = sduPending(sdu) || manual.syncing;

  const options = [
    ...(periods.data || []).map(p => ({ value: `${p.year}-${p.term}`, label: termLabel(p.year, p.term) })),
    { value: 'all', label: 'All terms' },
  ];
  const noTerms = (periods.data || []).length === 0;
  const rowCount = data.data ? data.data[0].items.length + data.data[1].items.length : 0;

  let body;
  if ((data.loading && !data.data) || (periods.loading && !periods.data)) {
    body = <GradesSkeleton label="Loading grades..." />;
  } else if (data.error || periods.error) {
    body = <ErrorBox message={data.error || periods.error || 'Could not load terms'} onRetry={reloadAll} />;
  } else if (rowCount === 0 && pending) {
    body = <GradesSkeleton />;
  } else if (rowCount === 0 && sduFailed(sdu, 'grades', 'attendance')) {
    body = <SduUnavailable what="grades and absences" onRetry={sduUsable(sdu) ? manual.run : undefined} busy={manual.syncing} />;
  } else if (rowCount === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')) {
    body = <SduNotReady />;
  } else if (data.data) {
    body = <GradesTable grades={data.data[0].items} absences={data.data[1].items} courseLink={courseUrl} />;
  }

  return (
    <div>
      <PageHeader
        title="Grades & Absences"
        description="As reported by SDU for each course"
        actions={<FetchedAt value={data.data?.[0].fetchedAt} pending={sdu?.syncing || manual.syncing} />}
      />

      <SduConnectionBanner status={sdu} />
      {sdu && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}

      <div className="max-w-[240px] mb-4">
        {noTerms && (pending || (periods.loading && !periods.data)) ? (
          <div aria-hidden>
            <div className="text-xs font-medium text-fg-muted mb-1">Term</div>
            <Skeleton className="h-[30px] w-full" />
          </div>
        ) : (
          <Select
            label="Term"
            value={selected || options[0]?.value}
            onChange={setSelected}
            options={options}
          />
        )}
      </div>

      {body}
    </div>
  );
}

// ---- Transcript & Curriculum ----

const TRANSCRIPT_HEADERS = ['Code', 'Course', 'Credits', 'ECTS', 'Grade', 'Letter', 'Points'];
const CURRICULUM_HEADERS = ['Sem.', 'Code', 'Course', 'Credits', 'ECTS', 'Type', 'Status'];

export function TranscriptTable({ items }: { items: TranscriptRecord[] }) {
  const bySemester = useMemo(() => {
    const groups = new Map<string, typeof items>();
    items.forEach(r => {
      const key = r.semester != null ? `Semester ${r.semester}` : 'Other';
      groups.set(key, [...(groups.get(key) || []), r]);
    });
    return [...groups.entries()];
  }, [items]);

  if (items.length === 0) {
    return <EmptyState title="No transcript records" description="SDU returned no completed courses for your transcript." />;
  }
  return (
    <div className="space-y-5 fade-in">
      {bySemester.map(([semester, rows]) => (
        <div key={semester}>
          <Divider label={semester} />
          <Table headers={TRANSCRIPT_HEADERS}>
            {rows.map(r => (
              <TR key={`${semester}-${r.courseCode}`}>
                <TD mono>{r.courseCode}</TD>
                <TD>{r.courseName || '—'}</TD>
                <TD muted>{fmtNum(r.credits)}</TD>
                <TD muted>{fmtNum(r.ects)}</TD>
                <TD muted>{r.gradePercent != null ? fmtNum(r.gradePercent, 1) : r.grade || '—'}</TD>
                <TD><span className="font-medium text-fg">{r.letterGrade || r.traditionalGrade || '—'}</span></TD>
                <TD mono>{fmtNum(r.gradePoint, 2)}</TD>
              </TR>
            ))}
          </Table>
        </div>
      ))}
    </div>
  );
}

export function StudentTranscript() {
  const [tab, setTab] = useState('Transcript');
  const transcript = useLoad(() => studentService.getTranscript());
  const curriculum = useLoad(() => studentService.getCurriculum());
  const isTranscript = tab === 'Transcript';
  const active = isTranscript ? transcript : curriculum;

  const reloadAll = () => {
    transcript.reload();
    curriculum.reload();
  };
  const sdu = useSduStatus(reloadAll);
  const manual = useManualSync(reloadAll);
  const pending = sduPending(sdu) || manual.syncing;
  const items = active.data?.items || [];
  const headers = isTranscript ? TRANSCRIPT_HEADERS : CURRICULUM_HEADERS;

  let body;
  if (active.loading && !active.data) {
    body = <LoadingBox headers={headers} />;
  } else if (active.error) {
    body = <ErrorBox message={active.error} onRetry={active.reload} />;
  } else if (items.length === 0 && pending) {
    body = <LoadingBox headers={headers} label={`Loading your ${isTranscript ? 'transcript' : 'study plan'} from SDU...`} />;
  } else if (items.length === 0 && sduFailed(sdu, isTranscript ? 'transcript' : 'curriculum')) {
    body = <SduUnavailable what={isTranscript ? 'your transcript' : 'your study plan'} onRetry={sduUsable(sdu) ? manual.run : undefined} busy={manual.syncing} />;
  } else if (items.length === 0 && !sduDatasetReady(sdu, isTranscript ? 'transcript' : 'curriculum')) {
    body = <SduNotReady />;
  } else if (isTranscript) {
    body = <TranscriptTable items={transcript.data?.items || []} />;
  } else if (items.length === 0) {
    body = <EmptyState title="No study plan" description="SDU returned no courses for your curriculum." />;
  } else {
    body = (
      <div className="fade-in">
        <Table headers={CURRICULUM_HEADERS}>
          {(curriculum.data?.items || []).map((c, i) => (
            <TR key={`${c.semester}-${c.courseCode}-${i}`}>
              <TD muted>{c.semester ?? '—'}</TD>
              <TD mono>{c.courseCode}</TD>
              <TD>{c.courseName || '—'}</TD>
              <TD muted>{fmtNum(c.credits)}</TD>
              <TD muted>{fmtNum(c.ects)}</TD>
              <TD muted>{[c.courseType, c.electiveGroup].filter(Boolean).join(' · ') || '—'}</TD>
              <TD>
                {c.passed ? (
                  <span className="text-xs font-medium text-risk-low">Passed</span>
                ) : (
                  <span className="text-xs text-fg-muted">{c.status || 'Not passed yet'}</span>
                )}
              </TD>
            </TR>
          ))}
        </Table>
        <p className="text-[11px] text-fg-subtle mt-2">“Not passed yet” includes courses planned for future semesters.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Transcript"
        description="Completed courses and your study plan"
        actions={<FetchedAt value={active.data?.fetchedAt} pending={sdu?.syncing || manual.syncing} />}
      />
      <SduConnectionBanner status={sdu} />
      {sdu && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}
      <Tabs tabs={['Transcript', 'Study Plan']} active={tab} onChange={setTab} />
      {body}
    </div>
  );
}

// ---- Alerts ----
/** Shown while any alert is unread, on whichever page: the count is over all alerts, not the visible ones. */
export function MarkAllReadButton({ version, onDone }: { version: unknown; onDone: () => void }) {
  const unread = useLoad(() => alertService.unreadCount(), [version]);
  const [isSaving, setIsSaving] = useState(false);
  if (!unread.data) return null;
  const markAll = async () => {
    setIsSaving(true);
    try {
      await alertService.markAllRead();
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not mark the alerts as read');
    } finally {
      setIsSaving(false);
    }
  };
  return <Btn variant="secondary" size="sm" onClick={markAll} disabled={isSaving}>Mark all as read</Btn>;
}

/** A user's alerts, newest first, with an unread filter and pages (US17); shared by students and advisors. */
export function AlertInbox({ description, load, onOpenStudent }: {
  description: string;
  load: (query: AlertQuery) => Promise<Page<AcademicAlert>>;
  onOpenStudent?: (id: string) => void;
}) {
  const params = useListParams();
  const isUnreadOnly = params.get('isRead') === 'false';
  const alerts = useLoad(() => load({ isRead: isUnreadOnly ? false : undefined, page: params.page }), [isUnreadOnly, params.page]);
  usePageInRange(alerts.data?.page, params.setPage);
  const content = alerts.data?.content;

  return (
    <div>
      <PageHeader title="Alerts" description={description} actions={<MarkAllReadButton version={alerts.data} onDone={alerts.reload} />} />
      <div className="flex gap-1.5 mb-4" role="group" aria-label="Which alerts">
        {([['all', 'All'], ['unread', 'Unread']] as const).map(([value, label]) => {
          const isActive = (value === 'unread') === isUnreadOnly;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={isActive}
              onClick={() => params.set('isRead', value === 'unread' ? 'false' : null)}
              className={cn(
                'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
                isActive ? 'bg-surface-muted text-fg border-border font-medium' : 'bg-transparent text-fg-muted border-border font-normal hover:text-fg'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
      {alerts.loading && !alerts.data ? <ListSkeleton rows={4} /> : alerts.error
        ? <ErrorBox message={alerts.error} onRetry={alerts.reload} />
        : isUnreadOnly && content?.length === 0
          ? <EmptyState title="No unread alerts" description="You have read everything." />
          : (
            <>
              <AlertList alerts={content || []} onOpenStudent={onOpenStudent} />
              {alerts.data && <Pagination page={alerts.data.page} onPage={params.setPage} noun="alerts" />}
            </>
          )}
    </div>
  );
}

export function StudentAlerts() {
  return (
    <AlertInbox
      description="Changes in your risk level, absence limits and reminders about your SDU connection"
      load={studentService.getAlerts}
    />
  );
}
