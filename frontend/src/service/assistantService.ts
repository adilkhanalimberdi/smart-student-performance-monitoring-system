import apiClient from './api';
import type { ApiResponse, AssistantConversation, AssistantMessage, Page } from '../types';

/** Asking stores the question; the answer is written in the background and read with getMessages. */
export const assistantService = {
  async getConsent(): Promise<boolean> {
    const response = await apiClient.get<ApiResponse<{ isAccepted: boolean }>>('/assistant/consent');
    return response.data.data.isAccepted;
  },
  async acceptConsent(): Promise<void> {
    await apiClient.post('/assistant/consent');
  },
  async getConversations(studentId?: string): Promise<Page<AssistantConversation>> {
    const response = await apiClient.get<ApiResponse<Page<AssistantConversation>>>('/assistant/conversations', { params: { studentId } });
    return response.data.data;
  },
  async createConversation(studentId?: string): Promise<AssistantConversation> {
    const response = await apiClient.post<ApiResponse<AssistantConversation>>('/assistant/conversations', { studentId });
    return response.data.data;
  },
  /** Deletes all of the user's conversations; returns how many. The daily question limit is not reset. */
  async deleteAllConversations(): Promise<number> {
    const response = await apiClient.delete<ApiResponse<{ deleted: number }>>('/assistant/conversations');
    return response.data.data.deleted;
  },
  async deleteConversation(id: string): Promise<void> {
    await apiClient.delete(`/assistant/conversations/${id}`);
  },
  async getMessages(id: string): Promise<AssistantMessage[]> {
    const response = await apiClient.get<ApiResponse<AssistantMessage[]>>(`/assistant/conversations/${id}/messages`);
    return response.data.data;
  },
  async ask(id: string, content: string, clientMessageId: string): Promise<AssistantMessage> {
    const response = await apiClient.post<ApiResponse<AssistantMessage>>(`/assistant/conversations/${id}/messages`, { content, clientMessageId });
    return response.data.data;
  },
  async retry(id: string, messageId: string): Promise<AssistantMessage> {
    const response = await apiClient.post<ApiResponse<AssistantMessage>>(`/assistant/conversations/${id}/messages/${messageId}/retry`);
    return response.data.data;
  },
  async getSuggestions(studentId?: string): Promise<string[]> {
    const response = await apiClient.get<ApiResponse<string[]>>('/assistant/suggestions', { params: { studentId } });
    return response.data.data;
  },
};

export default assistantService;
