import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssistantMessage } from '../types';
import { AssistantChat } from './AssistantChat';

const getStatus = vi.fn();
const getMessages = vi.fn<(id: string) => Promise<AssistantMessage[]>>();
const retry = vi.fn();
vi.mock('../service/aiService', () => ({ aiService: { getStatus: () => getStatus() } }));
vi.mock('../service/assistantService', () => ({
  assistantService: {
    getConsent: () => Promise.resolve(true),
    getConversations: () => Promise.resolve({
      content: [{ id: 'c1', studentId: 's1', title: 'Why is my risk medium?', createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-20T10:00:00Z' }],
      page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
    }),
    getSuggestions: () => Promise.resolve(['Why is my risk medium?']),
    getMessages: (id: string) => getMessages(id),
    retry: (id: string, messageId: string) => retry(id, messageId),
  },
}));

const message = (id: string, role: AssistantMessage['role'], status: AssistantMessage['status'], content = ''): AssistantMessage =>
  ({ id, role, status, content, createdAt: '2026-11-20T10:00:00Z' });

async function openConversation() {
  render(<AssistantChat />);
  fireEvent.click(await screen.findByText('Why is my risk medium?'));
}

describe('AssistantChat', () => {
  beforeEach(() => {
    getStatus.mockReset().mockResolvedValue({ isEnabled: true, isChatEnabled: true });
    getMessages.mockReset();
    retry.mockReset();
  });

  it('says so when the chat is off', async () => {
    getStatus.mockResolvedValue({ isEnabled: false, isChatEnabled: false });
    render(<AssistantChat studentId="s1" />);

    expect(await screen.findByText('The assistant is not available right now')).toBeInTheDocument();
  });

  it('shows the answer once a poll finds it written', async () => {
    getMessages
      .mockResolvedValueOnce([message('q1', 'USER', 'COMPLETE', 'Why?'), message('a1', 'ASSISTANT', 'PENDING')])
      .mockResolvedValue([message('q1', 'USER', 'COMPLETE', 'Why?'), message('a1', 'ASSISTANT', 'COMPLETE', 'Because of **absences**.')]);
    await openConversation();

    expect(await screen.findByText(/Thinking/)).toBeInTheDocument();
    expect(await screen.findByText('absences', {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(/Thinking/)).toBeNull();
  });

  it('shows the part of the answer that is already written', async () => {
    getMessages.mockResolvedValue([message('q1', 'USER', 'COMPLETE', 'Why?'), message('a1', 'ASSISTANT', 'PENDING', 'Your risk is medium because')]);
    await openConversation();

    expect(await screen.findByText('Your risk is medium because')).toBeInTheDocument();
    expect(screen.queryByText(/Thinking/)).toBeNull();
  });

  it('offers Try again only on the last answer', async () => {
    getMessages.mockResolvedValue([
      message('q1', 'USER', 'COMPLETE', 'First'), message('a1', 'ASSISTANT', 'FAILED'),
      message('q2', 'USER', 'COMPLETE', 'Second'), message('a2', 'ASSISTANT', 'FAILED'),
    ]);
    retry.mockResolvedValue(message('a2', 'ASSISTANT', 'PENDING'));
    await openConversation();

    const buttons = await screen.findAllByRole('button', { name: /Try again/ });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(retry).toHaveBeenCalledWith('c1', 'a2'));
  });
});
