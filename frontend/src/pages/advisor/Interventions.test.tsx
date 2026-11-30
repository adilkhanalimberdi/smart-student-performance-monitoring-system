import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Intervention, Page } from '../../types';
import { StudentInterventions } from './Interventions';

const getInterventions = vi.fn<(id: string, page?: number) => Promise<Page<Intervention>>>();
const createIntervention = vi.fn();
const resolveIntervention = vi.fn();
vi.mock('../../service', () => ({
  advisorService: {
    getInterventions: (id: string, page?: number) => getInterventions(id, page),
    createIntervention: (id: string, note: string) => createIntervention(id, note),
    resolveIntervention: (id: string, outcome: string) => resolveIntervention(id, outcome),
  },
}));

const page = (content: Intervention[]): Page<Intervention> => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } });
const open: Intervention = {
  id: 'i1', studentId: 's1', studentName: 'Aruzhan', advisorName: 'Aliya', note: 'Met about Physics absences',
  status: 'OPEN', outcome: null, createdAt: '2026-11-20T10:00:00Z', resolvedAt: null,
};

describe('StudentInterventions', () => {
  beforeEach(() => {
    getInterventions.mockReset().mockResolvedValue(page([open]));
    createIntervention.mockReset().mockResolvedValue(open);
    resolveIntervention.mockReset().mockResolvedValue({ ...open, status: 'RESOLVED' });
  });

  it('logs a follow-up and reloads the list', async () => {
    render(<MemoryRouter><StudentInterventions studentId="s1" /></MemoryRouter>);
    fireEvent.change(await screen.findByLabelText('Log a follow-up'), { target: { value: '  Called the student  ' } });
    fireEvent.click(screen.getByRole('button', { name: /Add/ }));

    await waitFor(() => expect(createIntervention).toHaveBeenCalledWith('s1', 'Called the student'));
    await waitFor(() => expect(getInterventions).toHaveBeenCalledTimes(2));
  });

  it('resolves an open one with its outcome', async () => {
    render(<MemoryRouter><StudentInterventions studentId="s1" /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('button', { name: /Resolve/ }));
    fireEvent.change(screen.getByLabelText('Outcome'), { target: { value: 'Attends again' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));

    await waitFor(() => expect(resolveIntervention).toHaveBeenCalledWith('i1', 'Attends again'));
  });
});
