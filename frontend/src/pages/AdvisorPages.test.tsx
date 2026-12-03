import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SduDataset, SduStatus } from '../types';
import { advisorService } from '../service';
import { aiService } from '../service/aiService';
import { AdvisorSchedule, AdvisorStudyPlan } from './AdvisorPages';
import { AdvisorCoursePage } from './CoursePages';

const sdu = (overrides: Partial<SduStatus> = {}): SduStatus => ({
  connected: true, status: 'CONNECTED', syncing: false, lastSyncAt: '2026-12-01T10:00:00Z', lastSuccessAt: '2026-12-01T10:00:00Z',
  failedDatasets: [], datasets: [], ...overrides,
} as unknown as SduStatus);

const ready = (name: SduDataset) => ({ name, lastSuccessAt: '2026-12-01T10:00:00Z', failed: false }) as SduStatus['datasets'][number];
const empty = { items: [], fetchedAt: null };

describe("an advisor's view of a student's schedule and study plan", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(advisorService, 'getSchedule').mockResolvedValue(empty);
    vi.spyOn(advisorService, 'getCurriculum').mockResolvedValue(empty);
  });

  it('reads the schedule again when a sync finishes', async () => {
    const { rerender } = render(<AdvisorSchedule studentId="s1" sdu={sdu({ syncing: true, lastSyncAt: null })} />);
    expect(screen.queryByText('No classes scheduled')).not.toBeInTheDocument();

    rerender(<AdvisorSchedule studentId="s1" sdu={sdu({ datasets: [ready('schedule')] })} />);
    expect(screen.queryByText('No classes scheduled'), 'the old empty answer is not shown as the result').not.toBeInTheDocument();
    expect(await screen.findByText('No classes scheduled')).toBeInTheDocument();
    expect(advisorService.getSchedule).toHaveBeenCalledTimes(2);
  });

  it('tells a failed study plan from an empty one', async () => {
    const { unmount } = render(<AdvisorStudyPlan studentId="s1" sdu={sdu({ failedDatasets: ['curriculum'] })} />);
    expect(await screen.findByText(/the study plan/)).toBeInTheDocument();
    unmount();

    render(<AdvisorStudyPlan studentId="s1" sdu={sdu({ datasets: [ready('curriculum')] })} />);
    expect(await screen.findByText('No study plan')).toBeInTheDocument();
  });

  it("names the student on a course's page", async () => {
    vi.spyOn(advisorService, 'getStudent').mockResolvedValue({ student: { fullName: 'Aruzhan Test' } } as Awaited<ReturnType<typeof advisorService.getStudent>>);
    vi.spyOn(advisorService, 'getAbsenceLimits').mockResolvedValue({ warnPercent: 15 } as Awaited<ReturnType<typeof advisorService.getAbsenceLimits>>);
    vi.spyOn(aiService, 'getStatus').mockRejectedValue(new Error('off'));
    const course = { lesson: 'Physics 1', year: 2026, term: 1, schedule: [], absenceLimitPercent: 20, riskLevel: 'LOW' };
    vi.spyOn(advisorService, 'getCourse').mockResolvedValue(course as unknown as Awaited<ReturnType<typeof advisorService.getCourse>>);

    render(
      <MemoryRouter initialEntries={['/advisor/students/s1/courses/Physics%201?year=2026&term=1']}>
        <Routes><Route path="/advisor/students/:studentId/courses/:lesson" element={<AdvisorCoursePage />} /></Routes>
      </MemoryRouter>
    );
    expect(await screen.findByRole('link', { name: 'Aruzhan Test' })).toHaveAttribute('href', '/advisor/students/s1');
  });
});
