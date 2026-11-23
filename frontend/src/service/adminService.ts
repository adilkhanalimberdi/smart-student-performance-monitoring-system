import apiClient from './api';
import type {
  ApiResponse,
  SduStatus,
  AdminOverviewStats,
  AdminUser,
  AdminUserQuery,
  AdminStudentQuery,
  Page,
  AdminStudent,
  AdminRiskConfig,
  AdminPasswordReset,
  CreateUserPayload,
  UpdateRiskConfigPayload,
} from '../types';

export const adminService = {
  async getStudentSdu(studentId: string): Promise<SduStatus> {
    const response = await apiClient.get<ApiResponse<SduStatus>>(`/admin/students/${studentId}/sdu`);
    return response.data.data;
  },
  async getOverviewStats(): Promise<AdminOverviewStats> {
    const response = await apiClient.get<ApiResponse<AdminOverviewStats>>('/admin/overview');
    return response.data.data;
  },

  async getUsers(query: AdminUserQuery = {}): Promise<Page<AdminUser>> {
    const response = await apiClient.get<ApiResponse<Page<AdminUser>>>('/admin/users', { params: query });
    return response.data.data;
  },

  /** Changes a staff account's full name and email (US3). */
  async updateUser(userId: string, payload: { fullName: string; email: string }): Promise<AdminUser> {
    const response = await apiClient.patch<ApiResponse<AdminUser>>(`/admin/users/${userId}`, payload);
    return response.data.data;
  },
  async createUser(payload: CreateUserPayload): Promise<AdminUser> {
    const response = await apiClient.post<ApiResponse<AdminUser>>('/admin/users', payload);
    return response.data.data;
  },

  async toggleUserStatus(userId: string): Promise<AdminUser> {
    const response = await apiClient.patch<ApiResponse<AdminUser>>(`/admin/users/${userId}/toggle-status`);
    return response.data.data;
  },

  async resetPassword(userId: string): Promise<AdminPasswordReset> {
    const response = await apiClient.post<ApiResponse<AdminPasswordReset>>(`/admin/users/${userId}/reset-password`);
    return response.data.data;
  },

  async getStudents(query: AdminStudentQuery = {}): Promise<Page<AdminStudent>> {
    const response = await apiClient.get<ApiResponse<Page<AdminStudent>>>('/admin/students', { params: query });
    return response.data.data;
  },

  async assignAdvisor(studentId: string, advisorId: string | null): Promise<AdminStudent> {
    const response = await apiClient.patch<ApiResponse<AdminStudent>>(`/admin/students/${studentId}/advisor`, { advisorId });
    return response.data.data;
  },

  async syncStudent(studentId: string): Promise<void> {
    await apiClient.post(`/admin/students/${studentId}/sync`);
  },

  async getRiskConfig(): Promise<AdminRiskConfig> {
    const response = await apiClient.get<ApiResponse<AdminRiskConfig>>('/admin/risk-config');
    return response.data.data;
  },

  async updateRiskConfig(payload: UpdateRiskConfigPayload): Promise<AdminRiskConfig> {
    const response = await apiClient.put<ApiResponse<AdminRiskConfig>>('/admin/risk-config', payload);
    return response.data.data;
  },
};
