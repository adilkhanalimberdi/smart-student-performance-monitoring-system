import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TelegramLink, TelegramStatus } from '../types';
import { TelegramNotifications } from './TelegramNotifications';

const getTelegram = vi.fn<() => Promise<TelegramStatus>>();
const createTelegramLink = vi.fn<() => Promise<TelegramLink>>();
const disconnectTelegram = vi.fn<() => Promise<void>>();
vi.mock('../service/userService', () => ({
  userService: {
    getTelegram: () => getTelegram(),
    createTelegramLink: () => createTelegramLink(),
    disconnectTelegram: () => disconnectTelegram(),
  },
}));

const notConnected: TelegramStatus = { isAvailable: true, isConnected: false, connectedAt: null };

describe('TelegramNotifications', () => {
  beforeEach(() => {
    getTelegram.mockReset();
    createTelegramLink.mockReset();
    disconnectTelegram.mockReset();
  });

  it('is not shown when the server has no bot', async () => {
    getTelegram.mockResolvedValue({ isAvailable: false, isConnected: false, connectedAt: null });
    const { container } = render(<TelegramNotifications />);
    await waitFor(() => expect(getTelegram).toHaveBeenCalled());
    await waitFor(() => expect(container.textContent).toBe(''));
  });

  it('hands out the bot link to press Start in, instead of opening a window the browser may block', async () => {
    getTelegram.mockResolvedValue(notConnected);
    createTelegramLink.mockResolvedValue({ url: 'https://t.me/sspms_bot?start=abc', expiresAt: '2099-01-01T00:00:00Z' });
    render(<TelegramNotifications />);

    fireEvent.click(await screen.findByRole('button', { name: 'Connect Telegram' }));

    const link = await screen.findByRole('link', { name: 'Open the bot and press Start' });
    expect(link.getAttribute('href')).toBe('https://t.me/sspms_bot?start=abc');
    expect(link.getAttribute('rel')).toContain('noopener');
  });

  it('shows a connected chat and disconnects it', async () => {
    getTelegram.mockResolvedValueOnce({ isAvailable: true, isConnected: true, connectedAt: '2026-12-05T10:00:00Z' })
      .mockResolvedValue(notConnected);
    disconnectTelegram.mockResolvedValue();
    render(<TelegramNotifications />);

    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect Telegram' }));

    await waitFor(() => expect(disconnectTelegram).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('button', { name: 'Connect Telegram' })).toBeTruthy();
  });
});
