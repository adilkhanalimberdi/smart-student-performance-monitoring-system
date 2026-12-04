import { describe, expect, it } from 'vitest';
import type { ScheduleEntry } from '../types';
import { byDay, coursesOf, dayNumber, nextClass, nextClassSentence, placeOf, weekSummary } from './schedule';

const entry = (dayOfWeek: string, startTime: string, courseName: string): ScheduleEntry => ({
  courseCode: null, courseName, section: null, lessonType: 'Lecture', dayOfWeek, startTime, endTime: null,
  room: 'F-204', building: null, teacher: null, isOnline: false,
});

describe('nextClass', () => {
  // Thursday 19 Nov 2026, 12:00
  const now = new Date('2026-11-19T12:00:00');
  const week = [entry('Monday', '9:00', 'Calculus'), entry('Thursday', '10:00', 'Physics'), entry('Thursday', '14:00', 'Databases')];

  it('picks the next class today that has not started', () => {
    expect(nextClass(week, now)).toMatchObject({ when: 'Today', start: '14:00', entry: { courseName: 'Databases' } });
  });

  it('goes on to the next days when today is over', () => {
    expect(nextClass(week, new Date('2026-11-19T18:00:00'))).toMatchObject({ when: 'Monday', start: '09:00' });
    expect(nextClass([entry('Friday', '08:30', 'Physics')], now)).toMatchObject({ when: 'Tomorrow', start: '08:30' });
  });

  it('wraps to next week for a class earlier today', () => {
    expect(nextClass([entry('Thursday', '10:00', 'Physics')], now)).toMatchObject({ when: 'Thursday' });
  });

  it('is null without a usable timetable', () => {
    expect(nextClass([], now)).toBeNull();
    expect(nextClass([entry('', '', 'x')], now)).toBeNull();
  });

  it('reads Russian and Kazakh weekdays', () => {
    expect(dayNumber('Понедельник')).toBe(1);
    expect(dayNumber('Жұма')).toBe(5);
  });
});

describe('nextClassSentence', () => {
  it('says what, when and where', () => {
    const now = new Date('2026-11-19T12:00:00');
    const week = [entry('Thursday', '14:00', 'Databases'), entry('Friday', '9:00', 'Calculus')];
    expect(nextClassSentence(nextClass(week, now)!)).toBe('Next: Databases, today at 14:00 in F-204.');
    expect(nextClassSentence(nextClass(week, new Date('2026-11-19T18:00:00'))!)).toBe('Next: Calculus, tomorrow at 09:00 in F-204.');
    const online = { ...entry('Monday', '9:00', 'Physics'), isOnline: true };
    expect(nextClassSentence(nextClass([online], now)!)).toBe('Next: Physics, on Monday at 09:00, online.');
  });
});

describe('byDay', () => {
  it('groups by weekday in order and sorts each day by time, leaving out classes without a time', () => {
    const days = byDay([entry('Friday', '9:00', 'A'), entry('Monday', '14:00', 'B'), entry('Monday', '9:30', 'C'), entry('Tuesday', '', 'D')]);
    expect(days.map(d => d.day)).toEqual([1, 5]);
    expect(days[0].entries.map(e => e.courseName)).toEqual(['C', 'B']);
  });
});

describe('placeOf', () => {
  it('names the room and building, or says online', () => {
    expect(placeOf({ ...entry('Monday', '9:00', 'A'), building: 'Main' })).toBe('F-204, Main');
    expect(placeOf({ ...entry('Monday', '9:00', 'A'), isOnline: true })).toBe('Online');
    expect(placeOf({ ...entry('Monday', '9:00', 'A'), room: null })).toBe('—');
  });
});

describe('coursesOf', () => {
  it('groups classes by course with their types, teachers and count', () => {
    const lab = { ...entry('Tuesday', '11:00', 'Physics'), lessonType: 'Lab', teacher: 'Dr. Lee' };
    const courses = coursesOf([entry('Monday', '9:00', 'Physics'), lab, entry('Monday', '10:00', 'Calculus')]);
    expect(courses).toEqual([
      { code: 'Calculus', name: 'Calculus', types: ['Lecture'], teachers: [], weekly: 1 },
      { code: 'Physics', name: 'Physics', types: ['Lecture', 'Lab'], teachers: ['Dr. Lee'], weekly: 2 },
    ]);
  });
});

describe('weekSummary', () => {
  it('counts classes, courses and online classes in singular or plural', () => {
    expect(weekSummary([{ ...entry('Monday', '9:00', 'A'), isOnline: true }])).toBe('1 class a week across 1 course, 1 online.');
    expect(weekSummary([entry('Monday', '9:00', 'A'), entry('Monday', '10:00', 'B')])).toBe('2 classes a week across 2 courses.');
  });
});
