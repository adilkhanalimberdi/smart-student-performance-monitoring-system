import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  advisorCourseUrl, advisorStudentUrl, canOpen, courseRefFromLocation, courseUrl, homePath, paths, roleOfPath, toAdvisorStudentTab,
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
          <Route path={`${paths.studentCourses}/:lesson`} element={<Show />} />
          <Route path="*" element={<div data-testid="ref">no match</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(JSON.parse(screen.getByTestId('ref').textContent || 'null')).toEqual({ lesson: name, year: 2025, term: 1 });
  });

  it('leaves out year and term when they are unknown', () => {
    expect(courseUrl({ lesson: 'Algebra' })).toBe('/student/courses/Algebra');
    expect(courseRefFromLocation('/student/courses/Algebra', '')).toEqual({ lesson: 'Algebra', year: undefined, term: undefined });
  });

  it('ignores a malformed year or term instead of sending it to the API', () => {
    expect(courseRefFromLocation('/student/courses/Algebra', '?year=20x6&term=-1'))
      .toEqual({ lesson: 'Algebra', year: undefined, term: undefined });
  });

  it('opens a course of an advisor\'s student under that student', () => {
    const { pathname, search } = splitUrl(advisorCourseUrl('abc', { lesson: 'C / C++ 100%', year: 2026, term: 1 }));

    expect(pathname.startsWith('/advisor/students/abc/courses/')).toBe(true);
    expect(courseRefFromLocation(pathname, search, '/advisor/students/abc/courses')).toEqual({ lesson: 'C / C++ 100%', year: 2026, term: 1 });
  });

  it('rejects paths that are not a single course', () => {
    expect(courseRefFromLocation('/student/courses', '')).toBeNull();
    expect(courseRefFromLocation('/student/courses/a/b', '')).toBeNull();
    expect(courseRefFromLocation('/student/courses/%E0%A4%A', '')).toBeNull();
  });
});

describe('role guards', () => {
  it('sends each role to its own home', () => {
    expect(homePath('student')).toBe('/student');
    expect(homePath('advisor')).toBe('/advisor');
    expect(homePath('admin')).toBe('/admin');
  });

  it('knows which role owns a path', () => {
    expect(roleOfPath('/student/courses/x')).toBe('student');
    expect(roleOfPath('/advisor/students/1')).toBe('advisor');
    expect(roleOfPath('/admin')).toBe('admin');
    expect(roleOfPath('/studentish')).toBeNull();
    expect(roleOfPath('/settings')).toBeNull();
  });

  it('lets a role open only its own pages and the shared ones', () => {
    expect(canOpen('student', '/student/schedule')).toBe(true);
    expect(canOpen('student', '/admin/staff')).toBe(false);
    expect(canOpen('advisor', '/student')).toBe(false);
    expect(canOpen('admin', '/settings')).toBe(true);
    expect(canOpen('advisor', '/notifications')).toBe(true);
    expect(canOpen('admin', '/notifications')).toBe(false);
  });
});

describe('advisor student URLs', () => {
  it('puts the tab in the path and leaves the overview out', () => {
    expect(advisorStudentUrl('abc')).toBe('/advisor/students/abc');
    expect(advisorStudentUrl('abc', 'courses')).toBe('/advisor/students/abc/courses');
  });

  it('accepts known tabs only', () => {
    expect(toAdvisorStudentTab(undefined)).toBe('overview');
    expect(toAdvisorStudentTab('record')).toBe('record');
    expect(toAdvisorStudentTab('transcript')).toBe('record');
    expect(toAdvisorStudentTab('grades')).toBe('courses');
    expect(toAdvisorStudentTab('secrets')).toBeNull();
  });
});
