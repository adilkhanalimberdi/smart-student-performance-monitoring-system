import type { ScheduleEntry } from '../types';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// SDU may send the weekday as a number, an English name, or a Russian / Kazakh name
const DAY_ALIASES: Record<string, number> = {
  mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7,
  пон: 1, вто: 2, сре: 3, чет: 4, пят: 5, суб: 6, вос: 7,
  пн: 1, вт: 2, ср: 3, чт: 4, пт: 5, сб: 6, вс: 7,
  дүй: 1, сей: 2, сәр: 3, бей: 4, жұм: 5, сен: 6, жек: 7,
};

/** 1 = Monday ... 7 = Sunday, 0 when unknown. */
export function dayNumber(day: string | null): number {
  if (!day) return 0;
  const value = day.trim().toLowerCase();
  const numeric = Number(value);
  if (!Number.isNaN(numeric)) return numeric >= 1 && numeric <= 7 ? numeric : 0;
  return DAY_ALIASES[value.slice(0, 3)] ?? DAY_ALIASES[value.slice(0, 2)] ?? 0;
}

/** "9:00" -> "09:00", so times sort as strings. */
export function normalizeTime(time: string | null): string {
  if (!time) return '';
  const match = time.trim().match(/^(\d{1,2}):(\d{2})/);
  return match ? `${match[1].padStart(2, '0')}:${match[2]}` : time.trim();
}

export function minutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return Number.isNaN(h) || Number.isNaN(m) ? 0 : h * 60 + m;
}

export interface NextClass {
  entry: ScheduleEntry;
  /** "Today", "Tomorrow" or the weekday. */
  when: string;
  start: string;
}

/** The next class that has not started yet, looking a week ahead from `now`; null without a timetable. */
export function nextClass(entries: ScheduleEntry[], now: Date = new Date()): NextClass | null {
  const today = now.getDay() === 0 ? 7 : now.getDay();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  let best: { entry: ScheduleEntry; daysAhead: number; start: string } | null = null;
  for (const entry of entries) {
    const day = dayNumber(entry.dayOfWeek);
    const start = normalizeTime(entry.startTime);
    if (!day || !start) continue;
    let daysAhead = (day - today + 7) % 7;
    if (daysAhead === 0 && minutes(start) <= nowMinutes) daysAhead = 7;
    if (!best || daysAhead < best.daysAhead || (daysAhead === best.daysAhead && start < best.start)) {
      best = { entry, daysAhead, start };
    }
  }
  if (!best) return null;
  const when = best.daysAhead === 0 ? 'Today' : best.daysAhead === 1 ? 'Tomorrow' : DAYS[dayNumber(best.entry.dayOfWeek) - 1];
  return { entry: best.entry, when, start: best.start };
}

/** Where a class happens: "Online", "F-204, Main" or "—". */
export function placeOf(entry: ScheduleEntry): string {
  if (entry.isOnline) return 'Online';
  return [entry.room, entry.building].filter(Boolean).join(', ') || '—';
}

// SDU appends the hours and credits to a course name: "Law (2+1+0) [3cr / 5ECTS]"
const HOURS_SUFFIX = /\s*\(\d+\+\d+\+\d+\)/g;
const CREDITS_SUFFIX = /\s*\[[^\]]*\]/g;

/** A course name without SDU's hours and credits: "Law (2+1+0) [3cr / 5ECTS]" -> "Law". */
export function courseTitle(name: string | null): string | null {
  const title = name?.replace(HOURS_SUFFIX, '').replace(CREDITS_SUFFIX, '').trim();
  return title || null;
}

// SDU's class types: N is a lecture, P a practice, L a lab
const LESSON_TYPES: Record<string, string> = { N: 'Lecture', P: 'Practice', L: 'Lab' };

const LESSON_ORDER = ['Lecture', 'Practice', 'Lab'];

/** Lectures first, then practices and labs, each by section. */
function byLessonOrder(a: string, b: string): number {
  const rank = (label: string) => {
    const index = LESSON_ORDER.indexOf(label.split(' ')[0]);
    return index === -1 ? LESSON_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b);
}

/** The class type with its section, as a student knows their group: "Lecture 01", "Practice 06". */
export function lessonLabel(entry: Pick<ScheduleEntry, 'lessonType' | 'section'>): string {
  const type = entry.lessonType?.trim();
  return [type ? LESSON_TYPES[type.toUpperCase()] ?? type : null, entry.section?.trim()].filter(Boolean).join(' ');
}

/** The page's answer: "Next: Physics, today at 14:00 in F-204." */
export function nextClassSentence(next: NextClass): string {
  const name = courseTitle(next.entry.courseName) || next.entry.courseCode || 'a class';
  const when = next.when === 'Today' || next.when === 'Tomorrow' ? next.when.toLowerCase() : `on ${next.when}`;
  const place = placeOf(next.entry);
  const where = place === 'Online' ? ', online' : place === '—' ? '' : ` in ${place}`;
  return `Next: ${name}, ${when} at ${next.start}${where}.`;
}

export interface ScheduleDay {
  day: number;
  entries: ScheduleEntry[];
}

/** Classes by weekday, Monday first and each day by start time; classes without a day or time are left out. */
export function byDay(entries: ScheduleEntry[]): ScheduleDay[] {
  const days = new Map<number, ScheduleEntry[]>();
  for (const entry of entries) {
    const day = dayNumber(entry.dayOfWeek);
    if (!day || !normalizeTime(entry.startTime)) continue;
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, list]) => ({ day, entries: list.sort((a, b) => normalizeTime(a.startTime).localeCompare(normalizeTime(b.startTime))) }));
}

/** Classes by weekday and start time; those without a day come last. */
export function inWeekOrder(entries: ScheduleEntry[]): ScheduleEntry[] {
  const dayOf = (entry: ScheduleEntry) => dayNumber(entry.dayOfWeek) || 8;
  return [...entries].sort((a, b) => dayOf(a) - dayOf(b) || normalizeTime(a.startTime).localeCompare(normalizeTime(b.startTime)));
}

/** "1 class", "3 classes". */
export function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export interface ScheduleCourse { code: string; name: string | null; groups: string[]; teachers: string[]; weekly: number }

/** The key that ties a class to its course, in the grid and in the course list. */
export function courseKey(entry: ScheduleEntry): string {
  return entry.courseCode || entry.courseName || '—';
}

/** The courses behind the timetable, by code: class types with sections, classes a week and teachers. */
export function coursesOf(entries: ScheduleEntry[]): ScheduleCourse[] {
  const byCourse = new Map<string, { code: string; name: string | null; groups: Set<string>; teachers: Set<string>; weekly: number }>();
  entries.forEach(e => {
    const code = courseKey(e);
    const course = byCourse.get(code) || { code, name: courseTitle(e.courseName), groups: new Set<string>(), teachers: new Set<string>(), weekly: 0 };
    const group = lessonLabel(e);
    if (group) course.groups.add(group);
    if (e.teacher) course.teachers.add(e.teacher);
    course.weekly += 1;
    byCourse.set(code, course);
  });
  return [...byCourse.values()]
    .map(c => ({ ...c, groups: [...c.groups].sort(byLessonOrder), teachers: [...c.teachers] }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** "5 classes a week across 3 courses, 1 online." */
export function weekSummary(entries: ScheduleEntry[]): string {
  const online = entries.filter(e => e.isOnline).length;
  return `${countOf(entries.length, 'class', 'classes')} a week across ${countOf(coursesOf(entries).length, 'course')}${online > 0 ? `, ${online} online` : ''}.`;
}
