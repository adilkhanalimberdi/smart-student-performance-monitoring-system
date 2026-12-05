import apiClient from './api';
import type {
  ApiResponse,
  Absence,
  AbsenceLimits,
  CourseDetail,
  CourseRef,
  AcademicAlert,
  CurriculumCourse,
  Dataset,
  Grade,
  Period,
  ScheduleEntry,
  SduStatus,
  StudentDashboard,
  SyncResult,
  TranscriptRecord,
  AlertQuery,
  Page,
} from '../types';

// A sync reads live from SDU and can take well over a minute
const SYNC_TIMEOUT_MS = 180_000;

async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(url, { params });
  return response.data.data;
}

export const studentService = {
  getDashboard: () => get<StudentDashboard>('/student/dashboard'),
  getPeriods: () => get<Period[]>('/student/periods'),
  getGrades: (period?: Period) => get<Dataset<Grade>>('/student/grades', period ? { ...period } : undefined),
  getAbsences: (period?: Period) => get<Dataset<Absence>>('/student/absences', period ? { ...period } : undefined),
  getAbsenceLimits: () => get<AbsenceLimits>('/student/absence-limits'),
  getCourse: (ref: CourseRef) => get<CourseDetail>('/student/course', { ...ref }),
  getSchedule: () => get<Dataset<ScheduleEntry>>('/student/schedule'),
  getTranscript: () => get<Dataset<TranscriptRecord>>('/student/transcript'),
  getCurriculum: () => get<Dataset<CurriculumCourse>>('/student/curriculum'),
  getAlerts: (query: AlertQuery = {}) => get<Page<AcademicAlert>>('/student/alerts', { ...query }),
  getSduStatus: () => get<SduStatus>('/student/sdu'),

  async sync(): Promise<SyncResult> {
    const response = await apiClient.post<ApiResponse<SyncResult>>('/student/sdu/sync', undefined, { timeout: SYNC_TIMEOUT_MS });
    return response.data.data;
  },

  async disconnect(): Promise<SduStatus> {
    const response = await apiClient.post<ApiResponse<SduStatus>>('/student/sdu/disconnect');
    return response.data.data;
  },

  /** Deletes the account and all its data (US4); the tokens stop working. */
  async deleteAccount(): Promise<void> {
    await apiClient.delete('/student/account');
  },
};
