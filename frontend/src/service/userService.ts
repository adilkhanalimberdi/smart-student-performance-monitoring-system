import apiClient from './api';
import type { ApiResponse, AuthResponse, UserResponse } from '../types';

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
};

export default userService;
