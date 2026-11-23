import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { Role } from '../types';
import { RoleGuard } from './RoleGuard';
import { afterLoginPath } from '../routes';

function Where() {
  const location = useLocation();
  return <div data-testid="where">{location.pathname}|{JSON.stringify(location.state)}</div>;
}

function renderAt(path: string, role: Role | null, previousUser?: string) {
  cleanup();
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Where />} />
        <Route path="*" element={<RoleGuard role={role} previousUser={previousUser}><Where /></RoleGuard>} />
      </Routes>
    </MemoryRouter>
  );
  return screen.getByTestId('where').textContent;
}

describe('RoleGuard', () => {
  it('sends a visitor to the login page and remembers the page', () => {
    expect(renderAt('/student/courses/Algebra?year=2026&term=1', null))
      .toBe('/login|{"from":"/student/courses/Algebra?year=2026&term=1"}');
  });

  it('remembers whose session ended on the page', () => {
    expect(renderAt('/advisor/students/1', null, 'advisor.a'))
      .toBe('/login|{"from":"/advisor/students/1","fromUser":"advisor.a"}');
  });

  it('sends a visitor of the bare address to the login page without a return target', () => {
    expect(renderAt('/', null)).toBe('/login|null');
  });

  it("sends another role to its own home", () => {
    expect(renderAt('/admin/staff', 'student')).toBe('/student|null');
    expect(renderAt('/student', 'advisor')).toBe('/advisor|null');
    expect(renderAt('/notifications', 'admin')).toBe('/admin|null');
  });

  it('lets a role open its own and the shared pages', () => {
    expect(renderAt('/advisor/students/1/grades', 'advisor')).toBe('/advisor/students/1/grades|null');
    expect(renderAt('/settings', 'admin')).toBe('/settings|null');
  });
});

describe('afterLoginPath', () => {
  it('returns to the remembered page of the same role, else home', () => {
    expect(afterLoginPath('student', '/student/schedule')).toBe('/student/schedule');
    expect(afterLoginPath('student', '/student/courses/A?year=2026&term=1')).toBe('/student/courses/A?year=2026&term=1');
    expect(afterLoginPath('advisor', '/student/schedule')).toBe('/advisor');
    expect(afterLoginPath('admin', undefined)).toBe('/admin');
  });
});
