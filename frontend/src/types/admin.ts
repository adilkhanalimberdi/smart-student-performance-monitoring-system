export interface AdminOverviewStats {
  studentCount: number;
  teacherCount: number;
  advisorCount: number;
  adminCount: number;
  activeAccountsCount: number;
  totalAccountsCount: number;
  coursesCount: number;
  offeringsCount: number;
  enrollmentsCount: number;
  highRiskStudentsCount: number;
  mediumRiskStudentsCount: number;
  termName: string;
}

export type AdminUserRole = 'STUDENT' | 'TEACHER' | 'ADVISOR' | 'ADMIN';

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: AdminUserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminCourse {
  id: string;
  code: string;
  name: string;
  description: string | null;
  credits: number;
}

export interface AdminOffering {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  teacherId: string;
  teacherName: string;
  teacherUsername: string;
  termName: string;
  section: string;
  enrollmentCount: number;
}

export interface AdminRiskConfig {
  attendanceWeight: number;
  scoreWeight: number;
  missedWeight: number;
  mediumThreshold: number;
  highThreshold: number;
  attendanceWarn: number;
  attendanceCrit: number;
  scoreWarn: number;
  scoreCrit: number;
  updatedAt: string;
  updatedBy: string;
}

export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: AdminUserRole;
  faculty?: string;
  program?: string;
  studyYear?: number;
  advisorId?: string;
}

export interface CreateCoursePayload {
  code: string;
  name: string;
  description?: string;
  credits: number;
}

export interface CreateOfferingPayload {
  courseId: string;
  teacherId: string;
  termName: string;
  section: string;
}

export interface EnrollStudentPayload {
  studentId: string;
}

export interface UpdateRiskConfigPayload {
  attendanceWeight: number;
  scoreWeight: number;
  missedWeight: number;
  mediumThreshold: number;
  highThreshold: number;
  attendanceWarn: number;
  attendanceCrit: number;
  scoreWarn: number;
  scoreCrit: number;
}
