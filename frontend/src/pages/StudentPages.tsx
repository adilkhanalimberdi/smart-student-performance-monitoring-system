import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { ChevronRight, TrendingUp } from 'lucide-react';
import {
  PageHeader, RiskIndicator, Tabs, Table, TR, TD, Divider, EmptyState, Select,
  FetchedAt, LoadingBox, ErrorBox,
  SduConnectionBanner, RefreshButton,
} from '../components';
import type {
  Page, Period, StudentDashboard as Dashboard, Grade, Absence,
  AcademicAlert, CourseStatus, RiskPoint, TranscriptRecord,
} from '../types';
import { studentService } from '../service';
import { toRiskLevel, useLoad, fmtNum, fmtDate, fmtDateTime, termLabel } from '../utils';
import { cn } from '../utils/cn';

const riskCopy = {
  low: 'Your grades and absences are within acceptable ranges. Keep it up.',
  medium: 'Some courses need attention: check your absences and current grades.',
  high: 'You are at risk in one or more courses. Talk to your advisor soon.',
};

// ---- Building blocks shared with the advisor's student view ----

export function RiskAndGpa({ dashboard }: { dashboard: Dashboard }) {
  const level = toRiskLevel(dashboard.student.riskLevel);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-border rounded-[3px] mb-6 bg-surface">
      <div className="p-5 sm:px-6 border-b sm:border-b-0 sm:border-r border-border">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">Risk Status</div>
        <div className="flex items-center gap-3 mb-1.5">
          <RiskIndicator level={level} />
          <span className="text-xs text-fg-muted">score {fmtNum(dashboard.student.riskScore)}/100</span>
        </div>
        <div className="text-xs text-fg-muted">{riskCopy[level]}</div>
      </div>
      <div className="p-5 sm:px-6 border-b sm:border-b-0 sm:border-r border-border">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">Cumulative GPA</div>
        <div className="text-[28px] font-semibold mb-1 text-fg">{fmtNum(dashboard.student.cumulativeGpa, 2)}</div>
        <div className="text-xs text-fg-muted">From your SDU transcript</div>
      </div>
      <div className="p-5 sm:px-6">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">Credits Earned</div>
        <div className="text-[28px] font-semibold mb-1 text-fg">{dashboard.student.totalCredits ?? '—'}</div>
        <div className="text-xs text-fg-muted">
          {dashboard.student.totalEcts != null ? `${dashboard.student.totalEcts} ECTS` : 'ECTS not available'}
        </div>
      </div>
    </div>
  );
}

export function RiskTrend({ points }: { points: RiskPoint[] }) {
  const data = points.map(p => ({ when: fmtDateTime(p.computedAt), score: Number(p.score) }));
  return (
    <div className="mb-6">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3 flex items-center gap-1.5">
        <TrendingUp size={12} /> Risk Score Trend
      </div>
      {data.length < 2 ? (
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

export function CurrentCourses({ courses, period, fetchedAt }: {
  courses: CourseStatus[];
  period: Period | null;
  fetchedAt: string | null;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-baseline justify-between mb-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Current Courses{period ? ` · ${termLabel(period.year, period.term)}` : ''}
        </div>
        <FetchedAt value={fetchedAt} />
      </div>
      {courses.length === 0 ? (
        <EmptyState
          title="No current courses yet"
          description="Grades and absences appear here once SDU returns them for the current term."
        />
      ) : (
        <Table headers={['Course', 'Grade', 'Letter', 'Credits', 'Absences', 'Risk']}>
          {courses.map(course => (
            <TR key={course.lesson} riskLevel={toRiskLevel(course.riskLevel)}>
              <TD><span className="font-medium text-fg">{course.lesson}</span></TD>
              <TD mono>{fmtNum(course.grade, 1)}</TD>
              <TD muted>{course.letterGrade || '—'}</TD>
              <TD muted>{fmtNum(course.credits)}</TD>
              <TD><AbsenceValue value={course.absencePercent} /></TD>
              <TD><RiskIndicator level={toRiskLevel(course.riskLevel)} /></TD>
            </TR>
          ))}
        </Table>
      )}
      <p className="text-[11px] text-fg-subtle mt-2">
        Absences show the share of classes missed in each course, as reported by SDU.
      </p>
    </div>
  );
}

export function AlertList({ alerts, onOpenStudent }: { alerts: AcademicAlert[]; onOpenStudent?: (id: string) => void }) {
  if (alerts.length === 0) {
    return <EmptyState title="No alerts" description="You will be notified here when something needs your attention." />;
  }
  return (
    <div className="border border-border rounded-[3px] bg-surface divide-y divide-border">
      {alerts.map(alert => {
        const clickable = onOpenStudent && alert.relatedStudentId;
        return (
          <div
            key={alert.id}
            onClick={clickable ? () => onOpenStudent(alert.relatedStudentId as string) : undefined}
            className={cn(
              'flex items-start justify-between gap-3 px-4 py-3 border-l-[3px]',
              alert.severity === 'CRITICAL' ? 'border-l-risk-high' : alert.severity === 'WARNING' ? 'border-l-risk-medium' : 'border-l-transparent',
              clickable && 'cursor-pointer hover:bg-row-hover'
            )}
          >
            <div>
              <div className="text-[13px] font-medium text-fg">{alert.title}</div>
              <div className="text-xs text-fg-muted mt-0.5">{alert.message}</div>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-fg-subtle whitespace-nowrap">
              {fmtDate(alert.createdAt)}
              {clickable && <ChevronRight size={12} />}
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
// While the very first sync after sign-in is running, re-check this often
const FIRST_SYNC_POLL_MS = 8000;

export function StudentDashboard({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard());
  const [syncing, setSyncing] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const autoSynced = useRef(false);

  // Refreshing is quiet: no toasts, the page just picks up the new data. Problems show in the banner.
  const handleSync = useCallback(async () => {
    setSyncing(true);
    setSyncFailed(false);
    try {
      await studentService.sync();
    } catch {
      setSyncFailed(true);
    } finally {
      setSyncing(false);
      reload();
    }
  }, [reload]);

  const sdu = data?.sdu;
  const syncIfStale = useEffectEvent(() => {
    if (!sdu || autoSynced.current) return;
    autoSynced.current = true;
    const lastSync = sdu.lastSyncAt ? new Date(sdu.lastSyncAt).getTime() : 0;
    if (sdu.connected && Date.now() - lastSync > AUTO_SYNC_AFTER_MS) {
      void handleSync();
    }
  });
  useEffect(() => {
    if (!sdu) return;
    // Deferred so the dashboard renders first and the refresh runs outside the effect
    const timer = window.setTimeout(syncIfStale, 0);
    return () => window.clearTimeout(timer);
  }, [sdu]);

  const waitingForFirstSync = Boolean(sdu?.connected && !sdu.lastSyncAt);
  useEffect(() => {
    if (!waitingForFirstSync) return;
    const timer = window.setInterval(reload, FIRST_SYNC_POLL_MS);
    return () => window.clearInterval(timer);
  }, [waitingForFirstSync, reload]);

  // Read saved data only; polling must never trigger SDU sync or create risk snapshots.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [reload]);

  if (loading && !data) return <LoadingBox label="Loading your dashboard..." />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const { student } = data;
  const status = data.sdu;
  const neverSynced = !status.lastSyncAt && data.courses.length === 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={[student.fullName, student.sduStudentId, student.program].filter(Boolean).join(' · ')}
        actions={status.connected ? (
          <div className="flex items-center gap-3">
            {syncFailed && !syncing && <span className="text-[11px] text-fg-subtle">SDU did not answer, showing saved data</span>}
            <RefreshButton onClick={handleSync} busy={syncing} />
          </div>
        ) : undefined}
      />

      <SduConnectionBanner status={status} />

      {neverSynced && status.connected && (
        <div className="p-3 mb-5 border border-border bg-surface rounded-[3px] text-xs text-fg-muted">
          We are loading your data from SDU for the first time. This can take a minute; the page updates by itself.
        </div>
      )}

      <RiskAndGpa dashboard={data} />
      <CurrentCourses courses={data.courses} period={data.currentPeriod} fetchedAt={data.fetchedAt} />
      <RiskTrend points={data.riskHistory} />

      <div className="mb-6">
        <div className="flex items-baseline justify-between mb-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Recent Alerts</div>
          <button
            onClick={() => onNavigate('student-alerts')}
            className="bg-transparent border-0 p-0 text-xs text-accent cursor-pointer font-inherit hover:underline"
          >
            All alerts
          </button>
        </div>
        <AlertList alerts={data.alerts} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 border-t border-border text-[11px] text-fg-subtle">
        <span>
          SDU: <span className={cn('font-medium', status.connected ? 'text-risk-low' : 'text-risk-high')}>
            {status.connected ? 'connected' : 'not connected'}
          </span>
          {' · '}last sync {fmtDateTime(status.lastSyncAt)}
        </span>
        <button
          onClick={() => onNavigate('settings')}
          className="bg-transparent border-0 p-0 text-[11px] text-accent cursor-pointer font-inherit hover:underline"
        >
          Manage in Settings
        </button>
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

export function GradesTable({ grades, absences }: { grades: Grade[]; absences: Absence[] }) {
  const rows = mergeGradesAndAbsences(grades, absences);
  if (rows.length === 0) {
    return <EmptyState title="No grades for this term" description="SDU has not returned any grades or absences for this term." />;
  }
  return (
    <Table headers={['Course', 'Term', 'Grade', 'Letter', 'Final', 'Credits', 'ECTS', 'Absences']}>
      {rows.map(row => (
        <TR key={`${row.year}-${row.term}-${row.lesson}`}>
          <TD><span className="font-medium text-fg">{row.lesson}</span></TD>
          <TD muted>{termLabel(row.year, row.term)}</TD>
          <TD mono>{fmtNum(row.grade?.grade, 1)}</TD>
          <TD muted>{row.grade?.letterGrade || row.grade?.pfGrade || '—'}</TD>
          <TD mono>{fmtNum(row.grade?.finGrade, 1)}</TD>
          <TD muted>{fmtNum(row.grade?.credits)}</TD>
          <TD muted>{fmtNum(row.grade?.ects)}</TD>
          <TD><AbsenceValue value={row.absence?.absencePercent ?? null} /></TD>
        </TR>
      ))}
    </Table>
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

  const options = [
    ...(periods.data || []).map(p => ({ value: `${p.year}-${p.term}`, label: termLabel(p.year, p.term) })),
    { value: 'all', label: 'All terms' },
  ];

  return (
    <div>
      <PageHeader
        title="Grades & Absences"
        description="As reported by SDU for each course"
        actions={<FetchedAt value={data.data?.[0].fetchedAt} />}
      />

      <div className="max-w-[240px] mb-4">
        <Select
          label="Term"
          value={selected || options[0]?.value}
          onChange={setSelected}
          options={options}
        />
      </div>

      {data.loading && !data.data ? (
        <LoadingBox label="Loading grades..." />
      ) : data.error ? (
        <ErrorBox message={data.error} onRetry={data.reload} />
      ) : data.data ? (
        <GradesTable grades={data.data[0].items} absences={data.data[1].items} />
      ) : null}
    </div>
  );
}

// ---- Transcript & Curriculum ----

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
    return <EmptyState title="No transcript records" description="Completed courses appear here after a full sync with SDU." />;
  }
  return (
    <div className="space-y-5">
      {bySemester.map(([semester, rows]) => (
        <div key={semester}>
          <Divider label={semester} />
          <Table headers={['Code', 'Course', 'Credits', 'ECTS', 'Grade', 'Letter', 'Points']}>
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
  const active = tab === 'Transcript' ? transcript : curriculum;

  return (
    <div>
      <PageHeader title="Transcript" description="Completed courses and your study plan" actions={<FetchedAt value={active.data?.fetchedAt} />} />
      <Tabs tabs={['Transcript', 'Study Plan']} active={tab} onChange={setTab} />

      {active.loading && !active.data ? (
        <LoadingBox />
      ) : active.error ? (
        <ErrorBox message={active.error} onRetry={active.reload} />
      ) : tab === 'Transcript' ? (
        <TranscriptTable items={transcript.data?.items || []} />
      ) : (curriculum.data?.items || []).length === 0 ? (
        <EmptyState title="No study plan" description="Your curriculum appears here after a full sync with SDU." />
      ) : (
        <>
          <Table headers={['Sem.', 'Code', 'Course', 'Credits', 'ECTS', 'Type', 'Status']}>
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
        </>
      )}
    </div>
  );
}

// ---- Alerts ----
export function StudentAlerts() {
  const alerts = useLoad(() => studentService.getAlerts());

  return (
    <div>
      <PageHeader title="Alerts" description="Changes in your risk level and reminders about your SDU connection" />
      {alerts.loading && !alerts.data ? <LoadingBox /> : alerts.error
        ? <ErrorBox message={alerts.error} onRetry={alerts.reload} />
        : <AlertList alerts={alerts.data || []} />}
    </div>
  );
}
