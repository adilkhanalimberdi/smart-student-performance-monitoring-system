import apiClient from './api';
import type {
  ApiResponse,
  TeacherOfferingSummary,
  TeacherOfferingDetail,
  TeacherAssignment,
  TeacherGradebook,
  StudentPerformanceDetail,
  CreateAssignmentPayload,
  SubmitGradesPayload,
  MarkAttendancePayload,
} from '../types';

export const teacherService = {
  async getOfferings(): Promise<TeacherOfferingSummary[]> {
    const response = await apiClient.get<ApiResponse<TeacherOfferingSummary[]>>('/teacher/offerings');
    return response.data.data;
  },

  async getOfferingDetail(offeringId: string): Promise<TeacherOfferingDetail> {
    const response = await apiClient.get<ApiResponse<TeacherOfferingDetail>>(`/teacher/offerings/${offeringId}`);
    return response.data.data;
  },

  async createAssignment(offeringId: string, payload: CreateAssignmentPayload): Promise<TeacherAssignment> {
    const response = await apiClient.post<ApiResponse<TeacherAssignment>>(
      `/teacher/offerings/${offeringId}/assignments`,
      payload
    );
    return response.data.data;
  },

  async getGradebook(offeringId: string): Promise<TeacherGradebook> {
    const response = await apiClient.get<ApiResponse<TeacherGradebook>>(`/teacher/offerings/${offeringId}/gradebook`);
    return response.data.data;
  },

  async submitGrades(offeringId: string, payload: SubmitGradesPayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiResponse<{ message: string }>>(
      `/teacher/offerings/${offeringId}/grades`,
      payload
    );
    return response.data.data;
  },

  async markAttendance(offeringId: string, payload: MarkAttendancePayload): Promise<{ message: string }> {
    const response = await apiClient.post<ApiResponse<{ message: string }>>(
      `/teacher/offerings/${offeringId}/attendance`,
      payload
    );
    return response.data.data;
  },

  async getStudentPerformanceDetail(offeringId: string, studentId: string): Promise<StudentPerformanceDetail> {
    const response = await apiClient.get<ApiResponse<StudentPerformanceDetail>>(
      `/teacher/offerings/${offeringId}/students/${studentId}`
    );
    return response.data.data;
  },
};

export default teacherService;
