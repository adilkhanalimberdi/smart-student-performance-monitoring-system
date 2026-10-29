import { useMemo, useState } from 'react';
import { Clock, MapPin, Monitor, User } from 'lucide-react';
import {
  PageHeader, EmptyState, FetchedAt, LoadingBox, ErrorBox, Table, TR, TD, FirstSyncNotice, SduUnavailable, SduNotReady, SduConnectionBanner, SduSyncSummary,
} from '../components';
import type { ScheduleEntry } from '../types';
import { studentService } from '../service';
import { useLoad, useSduStatus, sduPending, sduFailed, sduDatasetReady, sduUsable } from '../utils';
import { cn } from '../utils/cn';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// SDU may send the weekday as a number, an English name, or a Russian / Kazakh name
const DAY_ALIASES: Record<string, number> = {
  mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7,
  пон: 1, вто: 2, сре: 3, чет: 4, пят: 5, суб: 6, вос: 7,
  пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6, вс: 7,
  дүй: 1, сей: 2, сәр: 3, бей: 4, жұм: 5, сен: 6, жек: 7,
};

/** 1 = Monday ... 7 = Sunday, 0 when unknown. */
function dayNumber(day: string | null): number {
  if (!day) return 0;
  const value = day.trim().toLowerCase();
  const numeric = Number(value);
  if (!Number.isNaN(numeric)) return numeric >= 1 && numeric <= 7 ? numeric : 0;
  return DAY_ALIASES[value.slice(0, 3)] ?? DAY_ALIASES[value.slice(0, 2)] ?? 0;
}

/** "9:00" -> "09:00", so times sort as strings. */
function normalizeTime(time: string | null): string {
  if (!time) return '';
  const match = time.trim().match(/^(\d{1,2}):(\d{2})/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : time.trim();
}

function minutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? 0 : h * 60 + m;
}

interface Slot {
  start: string;
  end: string;
}

interface Timetable {
  days: number[];
  slots: Slot[];
  cells: Map<string, ScheduleEntry[]>;
  unscheduled: ScheduleEntry[];
}

function buildTimetable(entries: ScheduleEntry[]): Timetable {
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

/** The next class from now within the coming week. */
function nextClass(entries: ScheduleEntry[]): { entry: ScheduleEntry; day: number; today: boolean } | null {
  const now = new Date();
  const today = todayNumber();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  let best: { entry: ScheduleEntry; day: number; offset: number } | null = null;

  entries.forEach(entry => {
    const day = dayNumber(entry.dayOfWeek);
    const start = normalizeTime(entry.startTime);
    if (!day || !start) return;
    let offset = ((day - today + 7) % 7) * 24 * 60 + minutes(start) - nowMinutes;
    if (offset < 0) offset += 7 * 24 * 60;
    if (!best || offset < best.offset) best = { entry, day, offset };
  });

  if (!best) return null;
  const found = best as { entry: ScheduleEntry; day: number; offset: number };
  return { entry: found.entry, day: found.day, today: found.day === today };
}

function place(entry: ScheduleEntry): string {
  if (entry.isOnline) return 'Online';
  return [entry.room, entry.building].filter(Boolean).join(', ') || '—';
}

function ClassCell({ entry }: { entry: ScheduleEntry }) {
  const type = entry.lessonType?.toLowerCase() || '';
  const accent = type.startsWith('lec') ? 'border-l-accent' : type.startsWith('lab') ? 'border-l-risk-medium' : 'border-l-risk-low';
  return (
    <div className={cn('border-l-[3px] bg-surface-muted/60 rounded-[2px] px-2 py-1.5 text-left', accent)}>
      <div className="text-[12px] font-semibold text-fg leading-tight">{entry.courseCode || entry.courseName || '—'}</div>
      {entry.lessonType && <div className="text-[11px] text-fg-muted">{entry.lessonType}{entry.section ? ` · ${entry.section}` : ''}</div>}
      <div className="text-[11px] text-fg-muted flex items-center gap-1 mt-0.5">
        {entry.isOnline ? <Monitor size={10} /> : <MapPin size={10} />}
        {place(entry)}
      </div>
    </div>
  );
}

export function StudentSchedule() {
  const { data, error, loading, reload } = useLoad(() => studentService.getSchedule());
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
  const timetable = useMemo(() => buildTimetable(entries), [entries]);
  const next = useMemo(() => nextClass(entries), [entries]);
  const today = todayNumber();

  const courses = useMemo(() => {
    const byCourse = new Map<string, { code: string; name: string | null; types: Set<string>; teachers: Set<string>; weekly: number }>();
    entries.forEach(e => {
      const code = e.courseCode || e.courseName || '—';
      const course = byCourse.get(code) || { code, name: e.courseName, types: new Set(), teachers: new Set(), weekly: 0 };
      if (e.lessonType) course.types.add(e.lessonType);
      if (e.teacher) course.teachers.add(e.teacher);
      course.weekly += 1;
      byCourse.set(code, course);
    });
    return [...byCourse.values()].sort((a, b) => a.code.localeCompare(b.code));
  }, [entries]);

  const onlineCount = entries.filter(e => e.isOnline).length;

  return (
    <div>
      <PageHeader
        title="Schedule"
        description="Current academic term"
        actions={<FetchedAt value={data?.fetchedAt} pending={sdu?.syncing || retrying} />}
      />
      <SduConnectionBanner status={sdu} />
      {sdu && <SduSyncSummary status={sdu} />}
      {sdu?.connected && !sdu.lastSyncAt && <FirstSyncNotice />}

      {(loading && !data) || (entries.length === 0 && (sduPending(sdu) || retrying)) ? (
        <LoadingBox label="Loading schedule..." headers={['Course', 'Class Types', 'Per Week', 'Teacher']} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : entries.length === 0 && sduFailed(sdu, 'schedule') ? (
        <SduUnavailable what="your schedule" onRetry={sduUsable(sdu) ? retry : undefined} busy={retrying} />
      ) : entries.length === 0 && !sduDatasetReady(sdu, 'schedule') ? (
        <SduNotReady />
      ) : entries.length === 0 ? (
        <EmptyState title="No classes scheduled" description="SDU has not returned a schedule for the current term." />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border border-border rounded-[3px] mb-6 bg-surface">
            <div className="p-4 sm:px-5 border-b sm:border-b-0 sm:border-r border-border">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-1.5">
                {next?.today ? 'Next class today' : 'Next class'}
              </div>
              {next ? (
                <>
                  <div className="text-[15px] font-semibold text-fg">{next.entry.courseCode || next.entry.courseName}</div>
                  <div className="text-xs text-fg-muted mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} />
                      {!next.today && `${DAYS[next.day - 1]}, `}{normalizeTime(next.entry.startTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {next.entry.isOnline ? <Monitor size={11} /> : <MapPin size={11} />}{place(next.entry)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-xs text-fg-muted">—</div>
              )}
            </div>
            <div className="p-4 sm:px-5 border-b sm:border-b-0 sm:border-r border-border">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-1.5">Classes per week</div>
              <div className="text-[22px] font-semibold text-fg">{entries.length}</div>
              <div className="text-xs text-fg-muted">{courses.length} courses{onlineCount > 0 ? ` · ${onlineCount} online` : ''}</div>
            </div>
            <div className="p-4 sm:px-5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-1.5">Today</div>
              <div className="text-[22px] font-semibold text-fg">
                {entries.filter(e => dayNumber(e.dayOfWeek) === today).length}
              </div>
              <div className="text-xs text-fg-muted">{DAYS[today - 1]}</div>
            </div>
          </div>

          <div className="overflow-x-auto border border-border rounded-[3px] bg-surface mb-6">
            <table className="w-full border-collapse table-fixed min-w-[720px]">
              <thead>
                <tr>
                  <th className="w-[92px] px-2 py-2 text-left text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border">
                    Time
                  </th>
                  {timetable.days.map(day => (
                    <th
                      key={day}
                      className={cn(
                        'px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wider border-b border-l border-border',
                        day === today ? 'text-accent bg-accent/5' : 'text-fg-muted'
                      )}
                    >
                      {DAYS[day - 1].slice(0, 3)}
                      {day === today && <span className="ml-1 normal-case font-medium tracking-normal">· today</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {timetable.slots.map(slot => {
                  const slotKey = `${slot.start}-${slot.end}`;
                  return (
                    <tr key={slotKey} className="border-b border-border last:border-b-0">
                      <td className="px-2 py-2 align-top font-mono text-[11px] text-fg-muted whitespace-nowrap">
                        {slot.start}
                        {slot.end && <div className="text-fg-subtle">{slot.end}</div>}
                      </td>
                      {timetable.days.map(day => {
                        const items = timetable.cells.get(`${day}|${slotKey}`) || [];
                        return (
                          <td key={day} className={cn('p-1.5 align-top border-l border-border', day === today && 'bg-accent/5')}>
                            <div className="space-y-1">
                              {items.map((entry, i) => <ClassCell key={i} entry={entry} />)}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3">Courses This Term</div>
          <Table headers={['Course', 'Class Types', 'Per Week', 'Teacher']}>
            {courses.map(c => (
              <TR key={c.code}>
                <TD>
                  <div className="font-medium text-fg">{c.code}</div>
                  {c.name && c.name !== c.code && <div className="text-xs text-fg-muted">{c.name}</div>}
                </TD>
                <TD muted>{[...c.types].join(', ') || '—'}</TD>
                <TD mono>{c.weekly}</TD>
                <TD muted>
                  {c.teachers.size > 0 ? (
                    <span className="inline-flex items-center gap-1"><User size={11} />{[...c.teachers].join(', ')}</span>
                  ) : '—'}
                </TD>
              </TR>
            ))}
          </Table>

          {timetable.unscheduled.length > 0 && (
            <p className="text-[11px] text-fg-subtle mt-3">
              {timetable.unscheduled.length} class(es) have no day or time in SDU and are listed only above.
            </p>
          )}
        </>
      )}
    </div>
  );
}

export default StudentSchedule;
