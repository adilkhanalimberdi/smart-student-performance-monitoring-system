import type { AttendanceStatus } from './design';

export type AssignmentType = 'HOMEWORK' | 'QUIZ' | 'MIDTERM' | 'FINAL' | 'PROJECT' | 'LAB';

export interface TeacherOfferingSummary {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  termName: string;
  section: string;
  enrollmentCount: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
}

export interface TeacherRosterStudent {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  currentScore: number | null;
  projectedFinalScore: number | null;
  absenceRate: number;
  riskIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface TeacherAssignment {
  id: string;
  title: string;
  type: AssignmentType;
  weight: number;
  maxScore: number;
  dueDate: string | null;
}

export interface TeacherSession {
  id: string;
  sessionDate: string;
  topic: string | null;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
}

export interface TeacherOfferingDetail {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  description: string;
  credits: number;
  termName: string;
  section: string;
  enrollmentCount: number;
  roster: TeacherRosterStudent[];
  assignments: TeacherAssignment[];
  sessions: TeacherSession[];
}

export interface TeacherGradebookRow {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  currentScore: number | null;
  grades: Record<string, number | null>;
}

export interface TeacherGradebook {
  offeringId: string;
  courseCode: string;
  courseName: string;
  termName: string;
  section: string;
  assignments: TeacherAssignment[];
  rows: TeacherGradebookRow[];
}

export interface StudentPerformanceDetail {
  studentId: string;
  studentName: string;
  studentEmail: string;
  faculty: string;
  program: string;
  studyYear: number;
  cumulativeGpa: number;
  currentRiskScore: number;
  overallRiskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  offeringId: string;
  courseCode: string;
  courseName: string;
  termName: string;
  section: string;
  currentScore: number | null;
  projectedFinalScore: number | null;
  absenceRate: number;
  courseRiskIndicator: 'LOW' | 'MEDIUM' | 'HIGH';
  assignmentGrades: {
    assignmentId: string;
    title: string;
    type: AssignmentType;
    weight: number;
    maxScore: number;
    score: number | null;
    gradedAt: string | null;
  }[];
  attendanceHistory: {
    sessionId: string;
    sessionDate: string;
    topic: string | null;
    status: AttendanceStatus;
    markedAt: string;
  }[];
}

export interface CreateAssignmentPayload {
  title: string;
  type: AssignmentType;
  weight: number;
  maxScore: number;
  dueDate?: string;
}

export interface SubmitGradesPayload {
  grades: {
    enrollmentId: string;
    assignmentId: string;
    score: number | null;
  }[];
}

export interface MarkAttendancePayload {
  sessionDate: string;
  topic?: string;
  records: {
    enrollmentId: string;
    status: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE';
  }[];
}
