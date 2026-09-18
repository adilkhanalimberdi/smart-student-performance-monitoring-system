export type Role = 'student' | 'teacher' | 'advisor' | 'admin';
export type RiskLevel = 'low' | 'medium' | 'high';
export type AttendanceStatus = 'present' | 'absent' | 'excused' | 'late';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  username: string;
  active: boolean;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  credits: number;
  department: string;
}

export interface Offering {
  id: string;
  courseId: string;
  teacherId: string;
  term: string;
  section: string;
  enrollmentCount: number;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  gpa: number;
  riskLevel: RiskLevel;
  riskScore: number;
  advisorId: string;
}

export interface Assignment {
  id: string;
  offeringId: string;
  name: string;
  weight: number;
  maxScore: number;
  dueDate: string;
}

export interface Grade {
  studentId: string;
  assignmentId: string;
  score: number | null;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  offeringId: string;
  date: string;
  status: AttendanceStatus;
}

export interface Enrollment {
  studentId: string;
  offeringId: string;
  currentScore: number | null;
  attendanceRate: number;
  riskLevel: RiskLevel;
}

export interface Intervention {
  id: string;
  studentId: string;
  advisorId: string;
  date: string;
  type: string;
  notes: string;
  status: 'open' | 'resolved';
}

export interface Alert {
  id: string;
  userId: string;
  date: string;
  message: string;
  read: boolean;
  category: 'risk' | 'grade' | 'attendance' | 'system';
}

export interface TranscriptEntry {
  term: string;
  courseCode: string;
  courseName: string;
  credits: number;
  grade: string;
  gpaPoints: number;
}

export type Page =
  | 'login'
  | 'student-dashboard' | 'student-courses' | 'student-course-detail'
  | 'student-attendance' | 'student-transcript' | 'student-alerts'
  | 'teacher-dashboard' | 'teacher-offering-detail'
  | 'teacher-gradebook' | 'teacher-attendance' | 'teacher-risk-view'
  | 'advisor-dashboard' | 'advisor-student-detail' | 'advisor-interventions' | 'advisor-alerts'
  | 'admin-overview' | 'admin-users' | 'admin-create-user'
  | 'admin-courses' | 'admin-offerings' | 'admin-risk-settings';
