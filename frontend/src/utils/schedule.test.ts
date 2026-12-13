import { describe, expect, it } from 'vitest';
import type { ScheduleEntry } from '../types';
import { byDay, courseTitle, coursesOf, dayNumber, inWeekOrder, lessonLabel, nextClass, nextClassSentence, placeOf, weekSummary } from './schedule';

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
    const law = entry('Thursday', '14:00', 'Law (2+1+0) [3cr / 5ECTS]');
    expect(nextClassSentence(nextClass([law], now)!)).toBe('Next: Law, today at 14:00 in F-204.');
  });
});

describe('byDay', () => {
  it('groups by weekday in order and sorts each day by time, leaving out classes without a time', () => {
    const days = byDay([entry('Friday', '9:00', 'A'), entry('Monday', '14:00', 'B'), entry('Monday', '9:30', 'C'), entry('Tuesday', '', 'D')]);
    expect(days.map(d => d.day)).toEqual([1, 5]);
    expect(days[0].entries.map(e => e.courseName)).toEqual(['C', 'B']);
  });
});

describe('inWeekOrder', () => {
  it('sorts by weekday and time and keeps classes without a day at the end', () => {
    const sorted = inWeekOrder([entry('', '', 'A'), entry('4', '14:30:00', 'B'), entry('2', '10:30:00', 'C'), entry('2', '9:30', 'D')]);
    expect(sorted.map(e => e.courseName)).toEqual(['D', 'C', 'B', 'A']);
  });
});

describe('courseTitle', () => {
  it('keeps the name and its own brackets but not the hours and credits', () => {
    expect(courseTitle('Law (2+1+0) [3cr / 5ECTS]')).toBe('Law');
    expect(courseTitle('Elective (Psychology) (1+0+0) [1cr / 2ECTS]')).toBe('Elective (Psychology)');
    expect(courseTitle('Databases')).toBe('Databases');
    expect(courseTitle(null)).toBeNull();
  });
});

describe('lessonLabel', () => {
  it("spells out SDU's class types and adds the section", () => {
    expect(lessonLabel({ lessonType: 'N', section: '01' })).toBe('Lecture 01');
    expect(lessonLabel({ lessonType: 'p', section: '06' })).toBe('Practice 06');
    expect(lessonLabel({ lessonType: 'Seminar', section: null })).toBe('Seminar');
    expect(lessonLabel({ lessonType: null, section: null })).toBe('');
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
  it('groups classes by course with their types and sections, teachers and count', () => {
    const lab = { ...entry('Tuesday', '11:00', 'Physics'), lessonType: 'Lab', section: '04', teacher: 'Dr. Lee' };
    const courses = coursesOf([entry('Monday', '9:00', 'Physics'), lab, entry('Monday', '10:00', 'Calculus')]);
    expect(courses).toEqual([
      { code: 'Calculus', name: 'Calculus', groups: ['Lecture'], teachers: [], weekly: 1 },
      { code: 'Physics', name: 'Physics', groups: ['Lecture', 'Lab 04'], teachers: ['Dr. Lee'], weekly: 2 },
    ]);
  });

  it('drops the hours and credits SDU adds to a course name', () => {
    const law = { ...entry('Monday', '8:30', 'Law (2+1+0) [3cr / 5ECTS]'), courseCode: 'MDE 162' };
    expect(coursesOf([law])[0]).toMatchObject({ code: 'MDE 162', name: 'Law' });
  });

  it('lists lectures before practices and labs', () => {
    const practice = { ...entry('Monday', '9:00', 'Law'), lessonType: 'P', section: '05' };
    const lecture = { ...entry('Friday', '9:00', 'Law'), lessonType: 'N', section: '01' };
    expect(coursesOf([practice, lecture])[0].groups).toEqual(['Lecture 01', 'Practice 05']);
  });
});

describe('weekSummary', () => {
  it('counts classes, courses and online classes in singular or plural', () => {
    expect(weekSummary([{ ...entry('Monday', '9:00', 'A'), isOnline: true }])).toBe('1 class a week across 1 course, 1 online.');
    expect(weekSummary([entry('Monday', '9:00', 'A'), entry('Monday', '10:00', 'B')])).toBe('2 classes a week across 2 courses.');
  });
});
