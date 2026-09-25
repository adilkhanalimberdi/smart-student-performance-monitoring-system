import apiClient from './api';
import type {
  ApiResponse,
  AdminOverviewStats,
  AdminUser,
  AdminUserRole,
  AdminCourse,
  AdminOffering,
  AdminRiskConfig,
  CreateUserPayload,
  CreateCoursePayload,
  CreateOfferingPayload,
  EnrollStudentPayload,
  UpdateRiskConfigPayload,
} from '../types';

export const adminService = {
  async getOverviewStats(): Promise<AdminOverviewStats> {
    const response = await apiClient.get<ApiResponse<AdminOverviewStats>>('/admin/overview');
    return response.data.data;
  },

  async getUsers(role?: AdminUserRole): Promise<AdminUser[]> {
    const response = await apiClient.get<ApiResponse<AdminUser[]>>('/admin/users', {
      params: role ? { role } : undefined,
    });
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

  async getCourses(): Promise<AdminCourse[]> {
    const response = await apiClient.get<ApiResponse<AdminCourse[]>>('/admin/courses');
    return response.data.data;
  },

  async createCourse(payload: CreateCoursePayload): Promise<AdminCourse> {
    const response = await apiClient.post<ApiResponse<AdminCourse>>('/admin/courses', payload);
    return response.data.data;
  },

  async deleteCourse(courseId: string): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiResponse<{ message: string }>>(`/admin/courses/${courseId}`);
    return response.data.data;
  },

  async getOfferings(): Promise<AdminOffering[]> {
    const response = await apiClient.get<ApiResponse<AdminOffering[]>>('/admin/offerings');
    return response.data.data;
  },

  async createOffering(payload: CreateOfferingPayload): Promise<AdminOffering> {
    const response = await apiClient.post<ApiResponse<AdminOffering>>('/admin/offerings', payload);
    return response.data.data;
  },

  async enrollStudent(offeringId: string, studentId: string): Promise<{ message: string }> {
    const payload: EnrollStudentPayload = { studentId };
    const response = await apiClient.post<ApiResponse<{ message: string }>>(
      `/admin/offerings/${offeringId}/enroll`,
      payload
    );
    return response.data.data;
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
