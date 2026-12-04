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
    expect(renderAt('/courses/Algebra?year=2026&term=1', null))
      .toBe('/login|{"from":"/courses/Algebra?year=2026&term=1"}');
  });

  it('remembers whose session ended on the page', () => {
    expect(renderAt('/students/1', null, 'advisor.a'))
      .toBe('/login|{"from":"/students/1","fromUser":"advisor.a"}');
  });

  it('sends a visitor of the bare address to the login page without a return target', () => {
    expect(renderAt('/', null)).toBe('/login|null');
  });

  it("sends another role to its own home", () => {
    expect(renderAt('/staff', 'student')).toBe('/|null');
    expect(renderAt('/courses', 'advisor')).toBe('/|null');
    expect(renderAt('/notifications', 'admin')).toBe('/|null');
  });

  it('lets a role open its own and the shared pages', () => {
    expect(renderAt('/students/1/grades', 'advisor')).toBe('/students/1/grades|null');
    expect(renderAt('/', 'student')).toBe('/|null');
    expect(renderAt('/settings', 'admin')).toBe('/settings|null');
  });
});

describe('afterLoginPath', () => {
  it('returns to the remembered page of the same role, else home', () => {
    expect(afterLoginPath('student', '/schedule')).toBe('/schedule');
    expect(afterLoginPath('student', '/courses/A?year=2026&term=1')).toBe('/courses/A?year=2026&term=1');
    expect(afterLoginPath('advisor', '/schedule')).toBe('/');
    expect(afterLoginPath('admin', undefined)).toBe('/');
  });
});
