import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdvisorInsightState } from '../types';
import { ApiError } from '../service/api';
import { InsightPanel } from './InsightPanel';

const getInsight = vi.fn<(id: string) => Promise<AdvisorInsightState>>();
const requestInsight = vi.fn<(id: string) => Promise<AdvisorInsightState>>();
vi.mock('../service/advisorService', () => ({
  advisorService: {
    getInsight: (id: string) => getInsight(id),
    requestInsight: (id: string) => requestInsight(id),
  },
}));

const insight = {
  summary: 'Absences drive this risk: Physics 1 is at 22.5% of classes missed.',
  nextStep: 'Meet the student this week about Physics 1 attendance.',
  mainFactor: 'ABSENCE' as const,
  sourceRiskScore: 72,
  sourceRiskLevel: 'HIGH' as const,
  generatedAt: '2026-11-19T09:02:00Z',
};

describe('InsightPanel', () => {
  beforeEach(() => {
    getInsight.mockReset();
    requestInsight.mockReset();
  });

  it('is hidden entirely while insights are off', async () => {
    getInsight.mockResolvedValue({ isEnabled: false, isGenerating: false, isStale: false, hasFailed: false, insight: null });
    const { container } = render(<InsightPanel studentId="s1" />);

    await waitFor(() => expect(getInsight).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('offers to generate when there is no insight yet', async () => {
    getInsight.mockResolvedValue({ isEnabled: true, isGenerating: false, isStale: false, hasFailed: false, insight: null });
    requestInsight.mockResolvedValue({ isEnabled: true, isGenerating: true, isStale: false, hasFailed: false, insight: null });
    render(<InsightPanel studentId="s1" />);

    expect(await screen.findByText('No insight yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }));

    await waitFor(() => expect(requestInsight).toHaveBeenCalledWith('s1'));
  });

  it('shows the insight, its next step, and when the score changed since', async () => {
    getInsight.mockResolvedValue({ isEnabled: true, isGenerating: false, isStale: true, hasFailed: false, insight });
    render(<InsightPanel studentId="s1" />);

    expect(await screen.findByText(insight.summary)).toBeInTheDocument();
    expect(screen.getByText(insight.nextStep)).toBeInTheDocument();
    expect(screen.getByText(/Outdated, the score has changed since/)).toBeInTheDocument();
    expect(screen.getByText(/It does not change the risk score/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeInTheDocument();
  });

  it('explains the cooldown instead of failing', async () => {
    getInsight.mockResolvedValue({ isEnabled: true, isGenerating: false, isStale: false, hasFailed: false, insight });
    requestInsight.mockRejectedValue(new ApiError('too soon', 429, 'INSIGHT_COOLDOWN', { retryAfterSeconds: 290 }));
    render(<InsightPanel studentId="s1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Regenerate' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 5 min.');
  });

  it('says when the last attempt failed and keeps the button usable', async () => {
    getInsight.mockResolvedValue({ isEnabled: true, isGenerating: false, isStale: false, hasFailed: true, insight: null });
    render(<InsightPanel studentId="s1" />);

    expect(await screen.findByRole('status')).toHaveTextContent('The last attempt did not produce an insight');
    expect(screen.getByRole('button', { name: 'Generate' })).toBeEnabled();
  });

  it('keeps the button busy right after a request instead of offering it again', async () => {
    getInsight.mockResolvedValueOnce({ isEnabled: true, isGenerating: false, isStale: false, hasFailed: false, insight: null })
      .mockReturnValue(new Promise(() => {}));
    requestInsight.mockResolvedValue({ isEnabled: true, isGenerating: true, isStale: false, hasFailed: false, insight: null });
    render(<InsightPanel studentId="s1" />);

    fireEvent.click(await screen.findByRole('button', { name: 'Generate' }));

    expect(await screen.findByRole('button', { name: 'Writing...' })).toBeDisabled();
  });
});
