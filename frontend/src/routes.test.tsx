import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  advisorCourseUrl, advisorStudentUrl, afterLoginPath, canOpen, isNavItemActive, courseRefFromLocation, courseUrl, legacyPath, paths, toAdvisorStudentTab,
} from './routes';

const awkwardNames = ['Data Structures', 'Physics 1/2', 'Grade 100%', 'C# basics', 'A%2FB literal', 'Ünïcode ?&= name'];

function splitUrl(url: string) {
  const [pathname, search = ''] = url.split('?');
  return { pathname, search: search ? `?${search}` : '' };
}

describe('course URLs', () => {
  it.each(awkwardNames)('round-trips "%s" with its year and term', name => {
    const { pathname, search } = splitUrl(courseUrl({ lesson: name, year: 2026, term: 2 }));

    expect(courseRefFromLocation(pathname, search)).toEqual({ lesson: name, year: 2026, term: 2 });
  });

  it.each(awkwardNames)('keeps "%s" intact through the router', name => {
    function Show() {
      const location = useLocation();
      return <div data-testid="ref">{JSON.stringify(courseRefFromLocation(location.pathname, location.search))}</div>;
    }
    render(
      <MemoryRouter initialEntries={[courseUrl({ lesson: name, year: 2025, term: 1 })]}>
        <Routes>
          <Route path={`${paths.courses}/:lesson`} element={<Show />} />
          <Route path="*" element={<div data-testid="ref">no match</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(JSON.parse(screen.getByTestId('ref').textContent || 'null')).toEqual({ lesson: name, year: 2025, term: 1 });
  });

  it('leaves out year and term when they are unknown', () => {
    expect(courseUrl({ lesson: 'Algebra' })).toBe('/courses/Algebra');
    expect(courseRefFromLocation('/courses/Algebra', '')).toEqual({ lesson: 'Algebra', year: undefined, term: undefined });
  });

  it('ignores a malformed year or term instead of sending it to the API', () => {
    expect(courseRefFromLocation('/courses/Algebra', '?year=20x6&term=-1'))
      .toEqual({ lesson: 'Algebra', year: undefined, term: undefined });
  });

  it('opens a course of an advisor\'s student under that student', () => {
    const { pathname, search } = splitUrl(advisorCourseUrl('abc', { lesson: 'C / C++ 100%', year: 2026, term: 1 }));

    expect(pathname.startsWith('/students/abc/courses/')).toBe(true);
    expect(courseRefFromLocation(pathname, search, '/students/abc/courses')).toEqual({ lesson: 'C / C++ 100%', year: 2026, term: 1 });
  });

  it('rejects paths that are not a single course', () => {
    expect(courseRefFromLocation('/courses', '')).toBeNull();
    expect(courseRefFromLocation('/courses/a/b', '')).toBeNull();
    expect(courseRefFromLocation('/courses/%E0%A4%A', '')).toBeNull();
  });
});

describe('role guards', () => {
  it('lets a role open only its own pages and the shared ones', () => {
    expect(canOpen('student', '/')).toBe(true);
    expect(canOpen('student', '/schedule')).toBe(true);
    expect(canOpen('student', '/courses/Algebra')).toBe(true);
    expect(canOpen('student', '/staff')).toBe(false);
    expect(canOpen('student', '/students/1')).toBe(false);
    expect(canOpen('advisor', '/courses')).toBe(false);
    expect(canOpen('advisor', '/students/1/courses/A')).toBe(true);
    expect(canOpen('admin', '/students')).toBe(true);
    expect(canOpen('admin', '/settings')).toBe(true);
    expect(canOpen('advisor', '/notifications')).toBe(true);
    expect(canOpen('admin', '/notifications')).toBe(false);
    expect(canOpen('admin', '/students/1')).toBe(false);
    expect(canOpen('admin', '/students/1/courses/A')).toBe(false);
    // Owned by no role: let through, so the page says Not Found
    expect(canOpen('student', '/coursesish')).toBe(true);
    expect(canOpen('advisor', '/no-such-page')).toBe(true);
  });

  it('marks the menu item of the current page, Home only on itself', () => {
    expect(isNavItemActive({ to: '/' }, '/')).toBe(true);
    expect(isNavItemActive({ to: '/' }, '/courses')).toBe(false);
    expect(isNavItemActive({ to: '/courses' }, '/courses/Algebra')).toBe(true);
    expect(isNavItemActive({ to: '/', alsoActiveUnder: '/students' }, '/students/1/courses')).toBe(true);
    expect(isNavItemActive({ to: '/courses' }, '/coursesish')).toBe(false);
  });

  it('sends a user back to the page they wanted, moved to its current address', () => {
    expect(afterLoginPath('student', '/student/courses/A?year=2026&term=1')).toBe('/courses/A?year=2026&term=1');
    expect(afterLoginPath('advisor', '/schedule')).toBe('/');
    expect(afterLoginPath('admin', undefined)).toBe('/');
  });
});

describe('addresses from before D33', () => {
  it.each([
    ['/student', '/'],
    ['/student/', '/'],
    ['/student/courses', '/courses'],
    ['/student/courses/Physics%201%2F2', '/courses/Physics%201%2F2'],
    ['/student/absence-limits', '/courses'],
    ['/student/schedule', '/schedule'],
    ['/student/record', '/record'],
    ['/student/assistant', '/assistant'],
    ['/advisor', '/'],
    ['/advisor/students', '/students'],
    ['/advisor/students/abc/grades', '/students/abc/grades'],
    ['/advisor/students/abc/courses/A', '/students/abc/courses/A'],
    ['/advisor/interventions', '/follow-ups'],
    ['/admin', '/'],
    ['/admin/students', '/students'],
    ['/admin/staff', '/staff'],
    ['/admin/risk-formula', '/risk-formula'],
  ])('moves %s to %s', (old, current) => {
    expect(legacyPath(old)).toBe(current);
  });

  it('leaves current and unknown paths alone', () => {
    expect(legacyPath('/courses')).toBeNull();
    expect(legacyPath('/studentish')).toBeNull();
  });

  it('keeps a course name through the move', () => {
    const old = '/student/courses/' + encodeURIComponent('C / C++ 100%');
    expect(courseRefFromLocation(legacyPath(old) ?? '', '?year=2026')).toEqual({ lesson: 'C / C++ 100%', year: 2026, term: undefined });
  });
});

describe('advisor student URLs', () => {
  it('puts the tab in the path and leaves the overview out', () => {
    expect(advisorStudentUrl('abc')).toBe('/students/abc');
    expect(advisorStudentUrl('abc', 'courses')).toBe('/students/abc/courses');
  });

  it('accepts known tabs only', () => {
    expect(toAdvisorStudentTab(undefined)).toBe('overview');
    expect(toAdvisorStudentTab('record')).toBe('record');
    expect(toAdvisorStudentTab('transcript')).toBe('record');
    expect(toAdvisorStudentTab('grades')).toBe('courses');
    expect(toAdvisorStudentTab('interventions')).toBe('follow-ups');
    expect(toAdvisorStudentTab('secrets')).toBeNull();
  });
});
