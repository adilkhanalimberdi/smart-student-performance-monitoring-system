import { describe, expect, it } from 'vitest';
import type { ScheduleEntry } from '../types';
import { dayNumber, nextClass } from './schedule';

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
