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
