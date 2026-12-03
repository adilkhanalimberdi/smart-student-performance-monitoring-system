import apiClient from './api';
import type {
  ApiResponse,
  Absence,
  AbsenceLimits,
  AcademicAlert,
  AdvisorInsightState,
  AdvisorStudent,
  AdviseeQuery,
  AlertQuery,
  CourseDetail,
  CourseRef,
  CurriculumCourse,
  Page,
  ScheduleEntry,
  Dataset,
  Grade,
  Intervention,
  StudentDashboard,
  TranscriptRecord,
} from '../types';

async function get<T>(url: string, params?: object): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(url, { params });
  return response.data.data;
}

export const advisorService = {
  getStudents: (query: AdviseeQuery = {}) => get<Page<AdvisorStudent>>('/advisor/students', query),
  getAlerts: (query: AlertQuery = {}) => get<Page<AcademicAlert>>('/advisor/alerts', query),
  getStudent: (id: string) => get<StudentDashboard>(`/advisor/students/${id}`),
  getGrades: (id: string) => get<Dataset<Grade>>(`/advisor/students/${id}/grades`),
  getAbsences: (id: string) => get<Dataset<Absence>>(`/advisor/students/${id}/absences`),
  getTranscript: (id: string) => get<Dataset<TranscriptRecord>>(`/advisor/students/${id}/transcript`),
  getInterventions: (id: string, page = 0) => get<Page<Intervention>>(`/advisor/students/${id}/interventions`, { page }),
  getOpenInterventions: (page = 0) => get<Page<Intervention>>('/advisor/interventions', { page }),
  async createIntervention(studentId: string, note: string): Promise<Intervention> {
    const response = await apiClient.post<ApiResponse<Intervention>>(`/advisor/students/${studentId}/interventions`, { note });
    return response.data.data;
  },
  async resolveIntervention(id: string, outcome: string): Promise<Intervention> {
    const response = await apiClient.patch<ApiResponse<Intervention>>(`/advisor/interventions/${id}/resolve`, { outcome });
    return response.data.data;
  },
  getCourse: (id: string, ref: CourseRef) => get<CourseDetail>(`/advisor/students/${id}/course`, { ...ref }),
  getAbsenceLimits: (id: string) => get<AbsenceLimits>(`/advisor/students/${id}/absence-limits`),
  getSchedule: (id: string) => get<Dataset<ScheduleEntry>>(`/advisor/students/${id}/schedule`),
  getCurriculum: (id: string) => get<Dataset<CurriculumCourse>>(`/advisor/students/${id}/curriculum`),
  getInsight: (id: string) => get<AdvisorInsightState>(`/advisor/students/${id}/insight`),
  /** Starts a new AI insight; it appears in getInsight once written. */
  async requestInsight(id: string): Promise<AdvisorInsightState> {
    const response = await apiClient.post<ApiResponse<AdvisorInsightState>>(`/advisor/students/${id}/insight`);
    return response.data.data;
  },
};
