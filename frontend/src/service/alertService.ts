import apiClient from './api';
import type { ApiResponse } from '../types';

/** Fired after alerts are marked read, so the unread badge in the menu refreshes. */
export const ALERTS_CHANGED = 'spms:alerts-changed';

function changed() {
  window.dispatchEvent(new Event(ALERTS_CHANGED));
}

export const alertService = {
  async unreadCount(): Promise<number> {
    const response = await apiClient.get<ApiResponse<{ count: number }>>('/alerts/unread-count');
    return response.data.data.count;
  },

  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/alerts/${id}/read`);
    changed();
  },

  async markAllRead(): Promise<void> {
    await apiClient.post('/alerts/read-all');
    changed();
  },
};
