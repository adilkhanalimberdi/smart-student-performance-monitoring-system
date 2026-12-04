import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminOverviewStats, AdminRiskConfig, AdminStudent, AdminUser, Page } from '../../types';
import { AdminOverview } from './Overview';
import { UserManagement } from './Staff';
import { staffHeadline } from './staffText';
import { RiskSettings } from './RiskFormula';

const service = vi.hoisted(() => ({
  getOverviewStats: vi.fn<() => Promise<AdminOverviewStats>>(),
  getStudents: vi.fn<() => Promise<Page<AdminStudent>>>(),
  getUsers: vi.fn<() => Promise<Page<AdminUser>>>(),
  resetPassword: vi.fn(),
  getRiskConfig: vi.fn<() => Promise<AdminRiskConfig>>(),
  updateRiskConfig: vi.fn(),
}));
vi.mock('../../service', () => ({ adminService: service }));

const emptyPage = <T,>(content: T[] = []): Page<T> => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } });
const stats: AdminOverviewStats = {
  studentCount: 42, advisorCount: 3, adminCount: 1, activeAccountsCount: 43, totalAccountsCount: 44,
  sduConnectedCount: 36, sduReconnectNeededCount: 4, syncFailedCount: 0, sduExpiringSoonCount: 0,
  unassignedStudentsCount: 2, highRiskStudentsCount: 5, mediumRiskStudentsCount: 7,
};
const riskConfig: AdminRiskConfig = {
  absenceWeight: 40, gradeWeight: 40, gpaWeight: 20, mediumThreshold: 30, highThreshold: 60,
  absenceWarn: 15, absenceCrit: 25, gradeWarn: 70, gradeCrit: 50, gpaWarn: 2.5, gpaCrit: 2,
  updatedAt: '2026-12-01T10:00:00Z', updatedBy: 'admin',
};

describe('AdminOverview', () => {
  beforeEach(() => {
    service.getOverviewStats.mockResolvedValue(stats);
    service.getStudents.mockResolvedValue(emptyPage());
  });

  it('answers how many students reach SDU and names only what needs the admin', async () => {
    render(<MemoryRouter><AdminOverview /></MemoryRouter>);

    expect(await screen.findByRole('heading', { level: 1, name: '36 of 42 students are connected to SDU.' })).toBeInTheDocument();
    expect(screen.getByText('4 need to sign in with SDU again · 2 not connected · 2 without an advisor.')).toBeInTheDocument();
    expect(await screen.findByText("Every student's last sync worked.")).toBeInTheDocument();
    expect(screen.getByText('Active accounts')).toBeInTheDocument();
    expect(screen.getByText('of 44')).toBeInTheDocument();
  });
});

describe('UserManagement', () => {
  // A body in braces: a function returned from beforeEach runs as its cleanup, and the mock is one
  beforeEach(() => {
    service.getUsers.mockResolvedValue(emptyPage());
  });

  it('opens the new account dialog with focus in it and closes it with Escape', async () => {
    render(<MemoryRouter><UserManagement /></MemoryRouter>);
    const opener = await screen.findByRole('button', { name: /New staff account/ });
    // A real click focuses the button before the dialog opens; fireEvent does not
    opener.focus();
    fireEvent.click(opener);

    expect(screen.getByRole('dialog', { name: 'New staff account' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('keeps a new password open on Escape; only Done closes it', async () => {
    const advisor: AdminUser = { id: 'a1', username: 'demo.advisor', email: null, fullName: 'Demo Advisor', role: 'ADVISOR', isActive: true, createdAt: '2026-12-01T10:00:00Z' };
    service.getUsers.mockResolvedValue(emptyPage([advisor]));
    service.resetPassword.mockResolvedValue({ username: 'demo.advisor', password: 'generated-once' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<MemoryRouter><UserManagement /></MemoryRouter>);
    fireEvent.click((await screen.findAllByRole('button', { name: /Reset password/ }))[0]);

    expect(await screen.findByRole('dialog', { name: 'New password' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'New password' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows no count over the error when the list cannot load', async () => {
    service.getUsers.mockRejectedValue(new Error('Accounts are unavailable'));
    render(<MemoryRouter><UserManagement /></MemoryRouter>);

    expect(await screen.findByText('Accounts are unavailable')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Staff' })).toBeInTheDocument();
    expect(screen.queryByText(/accounts\./)).not.toBeInTheDocument();
  });
});

describe('staffHeadline', () => {
  it('counts by the chosen role and says "match" only while searching', () => {
    expect(staffHeadline(12, 'all', false)).toBe('12 accounts.');
    expect(staffHeadline(3, 'ADVISOR', false)).toBe('3 advisors.');
    expect(staffHeadline(1, 'ADMIN', false)).toBe('1 administrator.');
    expect(staffHeadline(1, 'STUDENT', true)).toBe('1 student matches.');
    expect(staffHeadline(0, 'all', true)).toBe('0 accounts match.');
  });
});

describe('RiskSettings', () => {
  beforeEach(() => {
    service.getRiskConfig.mockResolvedValue(riskConfig);
    service.updateRiskConfig.mockReset();
  });

  it('blocks saving and says why while the weights do not add up to 100', async () => {
    render(<MemoryRouter><RiskSettings /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: 'A student is at high risk from a score of 60.' })).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save formula' });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('GPA weight'), { target: { value: '30' } });
    expect(screen.getByText('The weights must add up to 100%; now they add up to 110%')).toBeInTheDocument();
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Absences weight'), { target: { value: '30' } });
    expect(screen.getByText('Saving rescores every student.')).toBeInTheDocument();
    expect(save).toBeEnabled();
  });
});
