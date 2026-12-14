import { useMemo, useState } from 'react';
import {
  EmptyState, ErrorBox, FirstSyncNotice, SduUnavailable, SduNotReady, SduConnectionBanner, SduSyncSummary,
  TableSkeleton, Skeleton, Section, TopLine, SduState,
} from '../components';
import type { ScheduleEntry } from '../types';
import { studentService } from '../service';
import { useLoad, useSduStatus, sduPending, sduFailed, sduDatasetReady, sduUsable, needsSduSignIn } from '../utils';
import {
  DAYS, byDay, countOf, courseKey, coursesOf, dayNumber, lessonLabel, nextClass, nextClassSentence, normalizeTime, placeOf, weekSummary,
} from '../utils/schedule';
import { cn } from '../utils/cn';

interface Slot {
  start: string;
  end: string;
}

interface TimetableGrid {
  days: number[];
  slots: Slot[];
  cells: Map<string, ScheduleEntry[]>;
  unscheduled: ScheduleEntry[];
}

function buildTimetable(entries: ScheduleEntry[]): TimetableGrid {
  const cells = new Map<string, ScheduleEntry[]>();
  const slots = new Map<string, Slot>();
  const days = new Set<number>([1, 2, 3, 4, 5]);
  const unscheduled: ScheduleEntry[] = [];

  entries.forEach(entry => {
    const day = dayNumber(entry.dayOfWeek);
    const start = normalizeTime(entry.startTime);
    if (!day || !start) {
      unscheduled.push(entry);
      return;
    }
    const end = normalizeTime(entry.endTime);
    const slotKey = `${start}-${end}`;
    slots.set(slotKey, { start, end });
    days.add(day);
    const key = `${day}|${slotKey}`;
    cells.set(key, [...(cells.get(key) || []), entry]);
  });

  return {
    days: [...days].sort((a, b) => a - b),
    slots: [...slots.values()].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)),
    cells,
    unscheduled,
  };
}

function todayNumber(): number {
  const day = new Date().getDay();
  return day === 0 ? 7 : day;
}

const HEAD = 'py-3 pr-4 text-left text-[13px] font-medium text-fg-3 border-b border-line';

// A course under the pointer glows in the accent everywhere it appears: its classes in the grid and its row in the list
const LIT = 'bg-accent-soft shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_45%,transparent),0_0_8px_-3px_color-mix(in_oklab,var(--accent)_40%,transparent)]';

/** Which course is under the pointer, shared by the grid and the course list. */
interface Highlight {
  course: string | null;
  onHover: (course: string | null) => void;
}

function ClassCell({ entry, highlight }: { entry: ScheduleEntry; highlight: Highlight }) {
  const course = courseKey(entry);
  return (
    <div
      onMouseEnter={() => highlight.onHover(course)}
      onMouseLeave={() => highlight.onHover(null)}
      className={cn('-mx-1.5 px-1.5 py-1 rounded-[4px] cursor-pointer transition-[background-color,box-shadow] duration-150', highlight.course === course && LIT)}
    >
      <div className="text-[13px] font-semibold text-fg leading-snug">{entry.courseCode || entry.courseName || '—'}</div>
      {lessonLabel(entry) && <div className="text-xs text-fg-2">{lessonLabel(entry)}</div>}
      <div className="text-xs text-fg-3">{placeOf(entry)}</div>
    </div>
  );
}

/** The answer of the timetable: the next class, then the week in numbers. A heading on the student's page, a line for the advisor. */
export function ScheduleAnswer({ entries, isHeading = false }: { entries: ScheduleEntry[]; isHeading?: boolean }) {
  const next = useMemo(() => nextClass(entries), [entries]);
  const sentence = next ? nextClassSentence(next) : 'No class in the timetable has a day and time.';
  return (
    <>
      {isHeading
        ? <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.01em] max-w-[900px] text-balance">{sentence}</h1>
        : <p className="m-0 font-display font-semibold text-2xl tracking-[-0.01em] text-balance">{sentence}</p>}
      <p className="m-0 mt-3 text-[17px] text-fg-2">{weekSummary(entries)}</p>
    </>
  );
}

/** The week (a grid on wide screens, a list by day on phones) and the courses behind it; shared with the advisor's tab. */
export function Timetable({ entries }: { entries: ScheduleEntry[] }) {
  const timetable = useMemo(() => buildTimetable(entries), [entries]);
  const days = useMemo(() => byDay(entries), [entries]);
  const courses = useMemo(() => coursesOf(entries), [entries]);
  const [litCourse, setLitCourse] = useState<string | null>(null);
  const highlight: Highlight = { course: litCourse, onHover: setLitCourse };
  const today = todayNumber();

  return (
    <>
      <Section title="This week" aside={countOf(entries.length, 'class', 'classes')}>
        {/* Each day keeps at least 110px; a week that does not fit scrolls instead of squeezing */}
        <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse table-fixed fade-in" style={{ minWidth: 84 + timetable.days.length * 110 }}>
          <thead>
            <tr>
              <th className={cn(HEAD, 'w-[84px]')}>Time</th>
              {timetable.days.map(day => (
                <th key={day} className={cn(HEAD, 'pl-3', day === today && 'text-accent')} aria-current={day === today ? 'date' : undefined}>
                  {DAYS[day - 1].slice(0, 3)}{day === today && ' · today'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timetable.slots.map(slot => {
              const slotKey = `${slot.start}-${slot.end}`;
              return (
                <tr key={slotKey} className="border-b border-line">
                  <td className="py-3 pr-4 align-top font-mono text-xs text-fg-2 whitespace-nowrap">
                    {slot.start}
                    {slot.end && <div className="text-fg-3">{slot.end}</div>}
                  </td>
                  {timetable.days.map(day => (
                    <td key={day} className={cn('py-2 pl-3 pr-2 align-top border-l border-line', day === today && 'bg-soft')}>
                      {(timetable.cells.get(`${day}|${slotKey}`) || []).map((entry, i) => <ClassCell key={i} entry={entry} highlight={highlight} />)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>

        <div className="md:hidden fade-in">
          {days.map(({ day, entries: list }) => (
            <div key={day} className="mt-5 first:mt-4">
              <h3 className={cn('m-0 mb-1 text-sm font-semibold', day === today ? 'text-accent' : 'text-fg')}>
                {DAYS[day - 1]}{day === today && ' · today'}
              </h3>
              <ul className="m-0 p-0 list-none">
                {list.map((entry, i) => (
                  <li key={i} className="grid grid-cols-[56px_1fr] gap-3 py-3 border-b border-line">
                    <span className="font-mono text-xs text-fg-2 pt-0.5">{normalizeTime(entry.startTime)}</span>
                    <span className="min-w-0">
                      <span className="block font-medium">{entry.courseCode || entry.courseName || '—'}</span>
                      <span className="block text-[13px] text-fg-2">{[lessonLabel(entry), placeOf(entry)].filter(Boolean).join(' · ')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {timetable.unscheduled.length > 0 && (
          <p className="m-0 mt-3 text-[13px] text-fg-3">
            {timetable.unscheduled.length === 1 ? 'One class has' : `${timetable.unscheduled.length} classes have`} no day or time in SDU and {timetable.unscheduled.length === 1 ? 'is' : 'are'} listed under Courses.
          </p>
        )}
      </Section>

      <Section title="Courses" aside={`${countOf(courses.length, 'course')} this term`}>
        <ul className="m-0 p-0 list-none">
          {courses.map(course => (
            <li
              key={course.code}
              onMouseEnter={() => setLitCourse(course.code)}
              onMouseLeave={() => setLitCourse(null)}
              className={cn(
                'grid grid-cols-1 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_90px_minmax(0,2fr)] gap-x-5 gap-y-0.5 -mx-2 px-2 py-3.5 border-b border-line cursor-pointer',
                'transition-[background-color,box-shadow] duration-150',
                litCourse === course.code ? LIT : 'hover:bg-soft'
              )}
            >
              <span className="min-w-0">
                <span className="block font-medium">{course.code}</span>
                {course.name && course.name !== course.code && <span className="block text-[13px] text-fg-2">{course.name}</span>}
              </span>
              <OneUnderAnother items={course.groups} empty="—" className="hidden sm:block" />
              <span className="hidden sm:block text-fg-2 tabular-nums">{course.weekly} a week</span>
              <OneUnderAnother items={course.teachers} empty="Teacher not in SDU" className="hidden sm:block" />
              <span className="sm:hidden text-[13px] text-fg-2">
                {[course.groups.join(', '), `${course.weekly} a week`, course.teachers.join('; ')].filter(Boolean).join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

/** Several values (sections, teachers) one per line instead of a comma-run. */
function OneUnderAnother({ items, empty, className }: { items: string[]; empty: string; className?: string }) {
  if (items.length === 0) return <span className={cn('text-fg-2', className)}>{empty}</span>;
  return (
    <ul className={cn('m-0 p-0 list-none text-fg-2', className)}>
      {items.map(item => <li key={item}>{item}</li>)}
    </ul>
  );
}

function ScheduleSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading schedule...</span>
      <Skeleton className="h-10 w-full max-w-[640px] mb-3" />
      <Skeleton className="h-4 w-64 mb-12" />
      <TableSkeleton headers={['Time', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']} rows={5} />
    </div>
  );
}

export function StudentSchedule() {
  const { data, error, loading, reload } = useLoad(() => studentService.getSchedule(), [], { cacheAs: 'student-schedule' });
  const sdu = useSduStatus(reload);
  const [retrying, setRetrying] = useState(false);
  async function retry() {
    setRetrying(true);
    try {
      await studentService.sync();
    } catch {
      // The page keeps showing what is missing
    } finally {
      setRetrying(false);
      reload();
    }
  }
  const entries = useMemo(() => data?.items || [], [data]);

  const hasEntries = entries.length > 0;

  let body;
  if ((loading && !data) || (!hasEntries && (sduPending(sdu) || retrying))) {
    body = <ScheduleSkeleton />;
  } else if (error) {
    body = <ErrorBox message={error} onRetry={reload} />;
  } else if (!hasEntries && sduFailed(sdu, 'schedule')) {
    body = <SduUnavailable what="your schedule" onRetry={sduUsable(sdu) ? retry : undefined} busy={retrying} />;
  } else if (!hasEntries && !sduDatasetReady(sdu, 'schedule')) {
    body = <SduNotReady />;
  } else if (!hasEntries) {
    body = <EmptyState title="No classes scheduled" description="SDU has not returned a timetable for the current term." />;
  } else {
    body = (
      <>
        <div data-tour="schedule"><ScheduleAnswer entries={entries} isHeading /></div>
        <Timetable entries={entries} />
      </>
    );
  }

  return (
    <div>
      <TopLine status={needsSduSignIn(sdu) ? null : <SduState status={sdu ?? null} />}>Schedule</TopLine>
      <SduConnectionBanner status={sdu} />
      {sdu && !needsSduSignIn(sdu) && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}
      {!hasEntries && <h1 className="m-0 mb-10 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.01em]">Schedule</h1>}
      {body}
    </div>
  );
}

export default StudentSchedule;
