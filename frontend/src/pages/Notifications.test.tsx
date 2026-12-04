import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AcademicAlert, Page } from '../types';
import { ALERTS_CHANGED } from '../service/alertService';
import { AlertInbox, AlertList } from './Notifications';

const unreadCount = vi.fn<() => Promise<number>>();
const markRead = vi.fn<(id: string) => Promise<void>>();
vi.mock('../service', () => ({
  alertService: {
    unreadCount: () => unreadCount(),
    markRead: (id: string) => markRead(id),
    markAllRead: vi.fn(),
  },
  studentService: { getAlerts: vi.fn() },
}));

const alert = (id: string, title: string): AcademicAlert => ({
  id, relatedStudentId: null, title, message: 'Check your absences.', alertType: 'RISK_LEVEL_UP', severity: 'WARNING',
  isRead: false, createdAt: '2026-11-20T10:00:00Z',
});
const page = (content: AcademicAlert[]): Page<AcademicAlert> => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } });

function renderInbox(alerts: AcademicAlert[]) {
  render(
    <MemoryRouter>
      <AlertInbox description="Your alerts." load={() => Promise.resolve(page(alerts))} />
    </MemoryRouter>
  );
}

describe('AlertInbox', () => {
  // The server's unread count: opening an alert lowers it and announces the change, as the real service does
  let unreadOnServer = 0;
  beforeEach(() => {
    unreadCount.mockReset().mockImplementation(async () => unreadOnServer);
    markRead.mockReset().mockImplementation(async () => {
      unreadOnServer -= 1;
      window.dispatchEvent(new Event(ALERTS_CHANGED));
    });
  });

  it('counts the unread alerts in the heading and follows an alert being opened', async () => {
    unreadOnServer = 2;
    renderInbox([alert('a1', 'Risk is now medium'), alert('a2', 'Absence limit near')]);

    expect(await screen.findByRole('heading', { level: 1, name: '2 unread.' })).toBeTruthy();
    fireEvent.click(screen.getByText('Risk is now medium'));

    expect(markRead).toHaveBeenCalledWith('a1');
    expect(await screen.findByRole('heading', { level: 1, name: '1 unread.' })).toBeTruthy();
  });

  it('says everything is read and hides Mark all as read when nothing is unread', async () => {
    unreadOnServer = 0;
    renderInbox([{ ...alert('a1', 'Risk is now medium'), isRead: true }]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Everything is read.' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).toBeNull();
  });
});

describe('AlertList', () => {
  it("shows someone else's alerts without letting them be opened or marked read", () => {
    markRead.mockReset();
    render(<MemoryRouter><AlertList alerts={[alert('a1', 'Risk is now medium')]} isReadOnly /></MemoryRouter>);

    fireEvent.click(screen.getByText('Risk is now medium'));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('img', { name: 'Unread' })).toBeNull();
    expect(markRead).not.toHaveBeenCalled();
  });
});
