import { useEffect, useEffectEvent, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles } from 'lucide-react';
import {
  PageHeader, ErrorBox, FirstSyncNotice, SduConnectionBanner, SduSyncSummary, RefreshButton,
  Skeleton, TableSkeleton, AiPrivacyNote, LimitBar,
} from '../../components';
import type { CourseStatus, StudentDashboard, ScheduleEntry } from '../../types';
import { studentService } from '../../service';
import { aiService } from '../../service/aiService';
import {
  toRiskLevel, useLoad, useManualSync, sduPending, sduFailed, sduUsable, riskDataAsOf,
} from '../../utils';
import { cn } from '../../utils/cn';
import { fmtDateTime, fmtGpa, fmtPercent, fmtRiskScore, riskLevelText } from '../../utils/format';
import { absenceLimits, attentionReason, coursesNeedingAttention, riskSentence } from '../../utils/riskText';
import { nextClass } from '../../utils/schedule';
import { courseUrl, paths } from '../../routes';
import { CurrentCourses, RiskDrivers, RiskTrend } from '../StudentPages';

// Opening Home refreshes data from SDU in the background when it is older than this
const AUTO_SYNC_AFTER_MS = 30 * 60 * 1000;
// While data is on its way from SDU, re-read saved data this often so it appears as soon as it lands
const PENDING_POLL_MS = 2000;
const IDLE_POLL_MS = 15000;

const LEVEL_DOT = { low: 'bg-risk-low', medium: 'bg-risk-medium', high: 'bg-risk-high' } as const;

/** Re-reads saved data (never SDU itself) on an interval while the tab is visible. */
function usePolling(reload: () => void, intervalMs: number) {
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') reload();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [reload, intervalMs]);
}

/** "Hello, Aruzhan"; just "Home" when SDU sent no name and the account carries the student id instead. */
function greeting(fullName: string | null | undefined): string {
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName && !/\d/.test(firstName) ? `Hello, ${firstName}` : 'Home';
}

function SectionTitle({ children, action }: { children: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between mb-2.5">
      <h2 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{children}</h2>
      {action}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-fg-muted">{label}</dt>
      <dd className="m-0 text-sm font-medium text-fg tabular-nums">{value}</dd>
    </div>
  );
}

/** Why the risk cannot be shown yet, in one sentence. */
function unknownReason(dashboard: StudentDashboard): string {
  const sdu = dashboard.sdu;
  if (sduPending(sdu)) return 'Your grades and absences are on their way from SDU.';
  if (!sdu.connected) return 'Connect SDU so your grades and absences can be checked.';
  if (sduFailed(sdu, 'grades', 'attendance')) return 'SDU did not return your grades and absences. Try refreshing later.';
  return 'SDU has not returned grades or absences for this term yet.';
}

/** The one card on Home: the risk in words, why, the key numbers and what to do next (UX_REDESIGN §3.1). */
function StatusBlock({ dashboard, isChatEnabled }: { dashboard: StudentDashboard; isChatEnabled: boolean }) {
  const { student, sdu } = dashboard;
  const level = toRiskLevel(student.riskLevel);
  const isRiskKnown = student.riskScore != null && (sdu.riskUpToDate || Boolean(sdu.lastSuccessAt) || dashboard.riskHistory.length > 0);
  const drivers = dashboard.riskDrivers ?? [];
  // The age of the data, not of the calculation (D24)
  const dataDate = riskDataAsOf(sdu) || sdu.lastSuccessAt || student.riskComputedAt;
  const question = `Why is my risk ${level}, and what should I do this week?`;

  return (
    <section aria-labelledby="status-title" className="mb-8 border border-border rounded-[4px] bg-surface p-5 sm:p-6">
      {isRiskKnown ? (
        <>
          <div className="flex items-center gap-2.5 mb-1.5">
            <span aria-hidden className={cn('w-2.5 h-2.5 rounded-full shrink-0', LEVEL_DOT[level])} />
            <h2 id="status-title" className="m-0 text-lg font-semibold text-fg">{riskLevelText(student.riskLevel)}</h2>
          </div>
          <p className="m-0 text-sm text-fg leading-relaxed max-w-[640px]">{riskSentence(student.riskLevel, drivers)}</p>
          {!sdu.riskUpToDate && dataDate && (
            <p className="m-0 mt-1 text-xs text-fg-muted">Based on data from {fmtDateTime(dataDate)}.</p>
          )}
        </>
      ) : (
        <>
          <h2 id="status-title" className="m-0 mb-1.5 text-lg font-semibold text-fg">Not enough data from SDU yet</h2>
          <p className="m-0 text-sm text-fg-muted">{unknownReason(dashboard)}</p>
        </>
      )}

      <dl className="grid grid-cols-3 gap-4 max-w-[420px] mt-4 mb-0">
        <Stat label="Risk score" value={isRiskKnown ? fmtRiskScore(student.riskScore) : '—'} />
        <Stat label="GPA" value={fmtGpa(student.cumulativeGpa)} />
        <Stat
          label="Credits"
          value={student.totalCredits != null
            ? `${student.totalCredits}${student.totalEcts != null ? ` · ${student.totalEcts} ECTS` : ''}`
            : '—'}
        />
      </dl>

      <div className="flex flex-wrap items-center gap-2 mt-5">
        {isChatEnabled && isRiskKnown && (
          <Link
            to={`${paths.studentAssistant}?ask=${encodeURIComponent(question)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] bg-accent text-accent-fg text-xs font-medium no-underline hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Sparkles size={13} aria-hidden /> What can I do?
          </Link>
        )}
        <Link
          to={paths.studentCourses}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] border border-border text-fg text-xs font-medium no-underline hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-accent"
        >
          See courses <ArrowRight size={13} aria-hidden />
        </Link>
      </div>

      {isRiskKnown && drivers.length > 0 && (
        <details className="mt-5 pt-4 border-t border-border group">
          <summary className="cursor-pointer text-xs text-accent select-none w-fit focus-visible:outline-2 focus-visible:outline-accent">
            How is this calculated?
          </summary>
          <div className="mt-3">
            <RiskDrivers drivers={drivers} isBare />
          </div>
        </details>
      )}
    </section>
  );
}

/**
 * Up to three courses at warning or worse, each with its limit bar; one quiet line when all is fine. Without
 * `hasCourseLinks` (advisors, who have no course pages yet) the items are not links.
 */
export function NeedsAttention({ dashboard, hasCourseLinks = true }: { dashboard: StudentDashboard; hasCourseLinks?: boolean }) {
  const { warn, crit } = absenceLimits(dashboard.riskDrivers ?? []);
  const courses = coursesNeedingAttention(dashboard.courses, warn);
  if (dashboard.courses.length === 0) return null;
  const period = dashboard.currentPeriod;
  const link = (course: CourseStatus) => courseUrl({ lesson: course.lesson, year: period?.year, term: period?.term });

  return (
    <section className="mb-8" aria-label="Needs attention">
      <SectionTitle>Needs attention</SectionTitle>
      {courses.length === 0 ? (
        <p className="m-0 text-sm text-fg-muted">All courses are within the limits.</p>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col divide-y divide-border border-y border-border">
          {courses.map(course => (
            <li key={course.lesson}>
              <AttentionItem to={hasCourseLinks ? link(course) : undefined}>
                <span className="text-sm font-medium truncate">{course.lesson}</span>
                <span className="text-xs text-fg-muted tabular-nums sm:order-last">{attentionReason(course, warn, crit)}</span>
                {course.absencePercent != null && (
                  <span className="col-span-2 sm:col-span-1 flex items-center gap-2">
                    <LimitBar value={Number(course.absencePercent)} warn={warn} crit={crit} className="flex-1" />
                    <span className="text-xs tabular-nums text-fg w-9 text-right">{fmtPercent(course.absencePercent)}</span>
                  </span>
                )}
              </AttentionItem>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ATTENTION_ITEM = 'grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1fr)_200px_auto] items-center gap-x-4 gap-y-1.5 py-3 px-1 no-underline text-fg';

function AttentionItem({ to, children }: { to?: string; children: React.ReactNode }) {
  if (!to) return <div className={ATTENTION_ITEM}>{children}</div>;
  return (
    <Link to={to} className={cn(ATTENTION_ITEM, 'hover:bg-row-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent')}>
      {children}
    </Link>
  );
}

function NextClassLine({ entries }: { entries: ScheduleEntry[] }) {
  const next = nextClass(entries);
  if (!next) return null;
  const { entry } = next;
  const details = [entry.courseName || entry.courseCode, entry.lessonType, entry.isOnline ? 'Online' : entry.room].filter(Boolean);
  return (
    <section className="mb-8" aria-label="Next class">
      <SectionTitle action={<Link to={paths.studentSchedule} className="text-xs text-accent no-underline hover:underline">Schedule</Link>}>
        Next class
      </SectionTitle>
      <p className="m-0 flex items-center gap-2 text-sm text-fg">
        <Clock size={14} className="text-fg-muted shrink-0" aria-hidden />
        <span className="font-medium tabular-nums">{next.when} {next.start}</span>
        <span className="text-fg-muted">· {details.join(' · ')}</span>
      </p>
    </section>
  );
}

function HomeSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading your home page...</span>
      <div className="mb-6"><Skeleton className="h-5 w-24 mb-2" /><Skeleton className="h-3 w-72 max-w-full" /></div>
      <div className="mb-8 border border-border rounded-[4px] bg-surface p-5 sm:p-6">
        <Skeleton className="h-5 w-40 mb-2" />
        <Skeleton className="h-3.5 w-full max-w-[520px] mb-5" />
        <div className="grid grid-cols-3 gap-4 max-w-[420px] mb-5">
          <Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" />
        </div>
        <Skeleton className="h-7 w-48" />
      </div>
      <Skeleton className="h-2.5 w-28 mb-3" />
      <Skeleton className="h-10 w-full mb-8" />
      <div className="border border-border rounded-[3px] bg-surface">
        <TableSkeleton headers={['Course', 'Grade', 'Letter', 'Credits', 'Absences', 'Risk']} rows={4} />
      </div>
    </div>
  );
}

/** The student's Home (UX_REDESIGN §3.1): what the risk is and why first, then what needs attention. */
export function StudentHome() {
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard());
  const schedule = useLoad(() => studentService.getSchedule());
  const ai = useLoad(() => aiService.getStatus());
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

  return (
    <div className="fade-in">
      <PageHeader
        title={greeting(student.fullName)}
        description={[student.program, student.sduStudentId].filter(Boolean).join(' · ')}
        actions={sduUsable(status) ? (
          <div className="flex items-center gap-3">
            {manual.failed && !isBusy && <span className="text-[11px] text-fg-subtle">SDU did not answer, showing saved data</span>}
            <RefreshButton onClick={manual.run} busy={isBusy} />
          </div>
        ) : undefined}
      />

      <SduConnectionBanner status={status} />
      <SduSyncSummary status={status} />
      {status.connected && !status.lastSyncAt && <FirstSyncNotice />}

      <StatusBlock dashboard={data} isChatEnabled={Boolean(ai.data?.isChatEnabled)} />
      <NeedsAttention dashboard={data} />
      <NextClassLine entries={schedule.data?.items ?? []} />

      <CurrentCourses
        courses={data.courses}
        period={data.currentPeriod}
        fetchedAt={data.fetchedAt}
        sdu={status}
        onRetry={sduUsable(status) ? manual.run : undefined}
        retrying={isBusy}
        courseLink={courseUrl}
      />
      {data.riskHistory.length >= 2 && <RiskTrend points={data.riskHistory} />}

      {/* At the end, so the main figures do not move down when it appears */}
      <AiPrivacyNote dismissible />
    </div>
  );
}

export default StudentHome;
