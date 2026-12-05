import apiClient from './api';
import type { ApiResponse, AuthResponse, TelegramLink, TelegramStatus, UserResponse } from '../types';

export const userService = {
  async getCurrentUser(): Promise<UserResponse> {
    const response = await apiClient.get<ApiResponse<UserResponse>>('/users/me');
    return response.data.data;
  },

  async getUserById(id: string): Promise<UserResponse> {
    const response = await apiClient.get<ApiResponse<UserResponse>>(`/users/${id}`);
    return response.data.data;
  },

  /** Staff only. Returns fresh tokens because the old refresh token stops working. */
  async changePassword(request: { currentPassword: string; newPassword: string }): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<AuthResponse>>('/users/me/password', request);
    return response.data.data;
  },

  async getTelegram(): Promise<TelegramStatus> {
    const response = await apiClient.get<ApiResponse<TelegramStatus>>('/users/me/telegram');
    return response.data.data;
  },

  async createTelegramLink(): Promise<TelegramLink> {
    const response = await apiClient.post<ApiResponse<TelegramLink>>('/users/me/telegram/link');
    return response.data.data;
  },

  async disconnectTelegram(): Promise<void> {
    await apiClient.delete('/users/me/telegram');
  },
};

export default userService;
