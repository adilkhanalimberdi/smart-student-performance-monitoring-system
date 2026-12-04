import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiStatus } from '../types';
import { AiPrivacyNote } from './AiPrivacyNote';
import { aiPrivacySeenKey } from '../utils/aiPrivacy';

const getStatus = vi.fn<() => Promise<AiStatus>>();
vi.mock('../service/aiService', () => ({ aiService: { getStatus: () => getStatus() } }));
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { username: 'student.one' } }) }));

const on: AiStatus = { isEnabled: true, isInsightsEnabled: true, isChatEnabled: false, fallbackProvider: null, provider: 'GEMINI' };

describe('AiPrivacyNote', () => {
  beforeEach(() => {
    localStorage.clear();
    getStatus.mockReset();
  });

  it('tells the student while AI is on and remembers a dismissal per user', async () => {
    getStatus.mockResolvedValue(on);
    render(<AiPrivacyNote dismissible />);

    expect(await screen.findByText(/Google's Gemini AI service/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss the AI privacy note' }));

    expect(screen.queryByText(/Gemini/)).not.toBeInTheDocument();
    expect(localStorage.getItem(aiPrivacySeenKey('student.one', on))).toBe('1');
  });

  it('stays in Settings even after it was dismissed on the dashboard', async () => {
    localStorage.setItem(aiPrivacySeenKey('student.one', on), '1');
    getStatus.mockResolvedValue(on);
    render(<AiPrivacyNote heading="AI and your data" />);

    expect(await screen.findByText(/Google's Gemini AI service/)).toBeInTheDocument();
    expect(screen.getByText('AI and your data')).toBeInTheDocument();
  });

  it('shows nothing on the dashboard while AI is off', async () => {
    getStatus.mockResolvedValue({ ...on, isEnabled: false, provider: null });
    const { container } = render(<AiPrivacyNote dismissible />);

    await waitFor(() => expect(getStatus).toHaveBeenCalled());
    expect(screen.queryByText(/SSPMS uses/)).not.toBeInTheDocument();
    expect(container).toBeEmptyDOMElement();
  });

  it('keeps its heading in place in Settings while the status loads, and nothing on the dashboard', () => {
    getStatus.mockReturnValue(new Promise(() => {}));
    const { unmount } = render(<AiPrivacyNote heading="AI and your data" />);
    expect(screen.getByRole('heading', { name: 'AI and your data' })).toBeInTheDocument();
    unmount();

    const { container } = render(<AiPrivacyNote dismissible />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says in Settings that AI is off instead of leaving a gap', async () => {
    getStatus.mockResolvedValue({ ...on, isEnabled: false, provider: null });
    render(<AiPrivacyNote heading="AI and your data" />);

    expect(await screen.findByText('AI features are switched off on this server, so no data goes to an AI service.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'AI and your data' })).toBeInTheDocument();
  });

  it('offers a retry in Settings when the status cannot be loaded', async () => {
    getStatus.mockRejectedValue(new Error('Network down'));
    render(<AiPrivacyNote heading="AI and your data" />);

    expect(await screen.findByText('Could not check which AI service SSPMS uses.')).toBeInTheDocument();
  });
});
