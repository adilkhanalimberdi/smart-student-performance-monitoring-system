import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdviseeQuery, AdvisorStudent, Page } from '../../types';
import { AdvisorDashboard } from './Students';

const getStudents = vi.fn<(query: AdviseeQuery) => Promise<Page<AdvisorStudent>>>();
vi.mock('../../service', () => ({ advisorService: { getStudents: (query: AdviseeQuery) => getStudents(query) } }));

const student: AdvisorStudent = {
  id: 's1', fullName: 'Aigerim Demo', sduStudentId: null, program: 'Computer Science', cumulativeGpa: 2.41, riskScore: 78,
  riskLevel: 'HIGH', riskComputedAt: '2026-12-04T10:00:00Z', mainFactor: { metric: 'GPA', points: 30, course: null, value: 2.41 },
  trend: 'RISING', sduStatus: 'CONNECTED', lastSyncAt: null, lastSuccessAt: null, isDataStale: false, openInterventionCount: 1,
};
const page = (total: number, content: AdvisorStudent[] = []): Page<AdvisorStudent> =>
  ({ content, page: { size: 20, number: 0, totalElements: total, totalPages: 1 } });

/** The counts the headline asks for by filter; the list itself is the page with the student. */
function answer(counts: { total: number; high: number; medium: number; stale: number }) {
  getStudents.mockImplementation(async (query = {}) => {
    if (query.size !== 1) return page(1, [student]);
    if (query.level === 'HIGH') return page(counts.high);
    if (query.level === 'MEDIUM') return page(counts.medium);
    if (query.isDataStale) return page(counts.stale);
    return page(counts.total);
  });
}

describe('AdvisorDashboard', () => {
  beforeEach(() => getStudents.mockReset());

  it('answers how many students are at high risk, with the rest in the line below', async () => {
    answer({ total: 24, high: 3, medium: 5, stale: 0 });
    render(<MemoryRouter><AdvisorDashboard /></MemoryRouter>);

    expect(await screen.findByRole('heading', { level: 1, name: '3 of your 24 students are at high risk.' })).toBeInTheDocument();
    expect(screen.getByText('5 at medium risk.')).toBeInTheDocument();
    expect((await screen.findAllByText('Aigerim Demo')).length).toBeGreaterThan(0);
  });

  it('says so when nobody is at high risk', async () => {
    answer({ total: 1, high: 0, medium: 0, stale: 1 });
    render(<MemoryRouter><AdvisorDashboard /></MemoryRouter>);

    expect(await screen.findByRole('heading', { level: 1, name: 'None of your 1 student is at high risk.' })).toBeInTheDocument();
    expect(screen.getByText('1 with data that may be out of date.')).toBeInTheDocument();
  });
});
