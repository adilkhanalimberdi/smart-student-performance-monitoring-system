import apiClient from './api';
import type {
  ApiResponse,
  Absence,
  AcademicAlert,
  AdvisorStudent,
  Dataset,
  Grade,
  StudentDashboard,
  TranscriptRecord,
} from '../types';

async function get<T>(url: string): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(url);
  return response.data.data;
}

export const advisorService = {
  getStudents: () => get<AdvisorStudent[]>('/advisor/students'),
  getAlerts: () => get<AcademicAlert[]>('/advisor/alerts'),
  getStudent: (id: string) => get<StudentDashboard>(`/advisor/students/${id}`),
  getGrades: (id: string) => get<Dataset<Grade>>(`/advisor/students/${id}/grades`),
  getAbsences: (id: string) => get<Dataset<Absence>>(`/advisor/students/${id}/absences`),
  getTranscript: (id: string) => get<Dataset<TranscriptRecord>>(`/advisor/students/${id}/transcript`),
};
