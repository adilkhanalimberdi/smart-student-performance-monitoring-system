import type { PageParams } from './api';
export type ApiRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type SduConnectionStatus = 'CONNECTED' | 'EXPIRED' | 'RECONNECT_REQUIRED' | 'REVOKED';
export type SyncStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED';

/** Rows synced from SDU, with the time SDU finished reading them. */
export interface Dataset<T> {
  items: T[];
  fetchedAt: string | null;
}

export interface Period {
  year: number;
  term: number;
}

export interface SduStatus {
  connected: boolean;
  status: SduConnectionStatus | null;
  expiresAt: string | null;
  lastSyncAt: string | null;
  lastSyncStatus: SyncStatus | null;
  lastSyncError: string | null;
  /** A sync with SDU is running right now. */
  syncing: boolean;
  /** Datasets the last sync could not refresh: profile, grades, attendance, transcript, curriculum, schedule. */
  failedDatasets: SduDataset[];
  lastSuccessAt: string | null;
  riskUpToDate: boolean;
  expiresSoon: boolean;
  datasets: DatasetSyncState[];
}

export interface DatasetSyncState {
  name: SduDataset;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  failed: boolean;
  errorCode: string | null;
}

export type SduDataset = 'profile' | 'grades' | 'attendance' | 'transcript' | 'curriculum' | 'schedule';

export interface StudentSummary {
  id: string;
  fullName: string;
  sduStudentId: string | null;
  email: string | null;
  program: string | null;
  advisorId: string | null;
  advisorName: string | null;
  sduAdvisorName: string | null;
  grantType: string | null;
  sduStatus: string | null;
  /** Null until the transcript has been synced. */
  cumulativeGpa: number | null;
  totalCredits: number | null;
  totalEcts: number | null;
  riskScore: number | null;
  riskLevel: ApiRiskLevel;
  /**
   * When the score was last calculated, also when it did not change; not the age of its data (a formula change
   * recalculates old data). Null until the first calculation after the upgrade.
   */
  riskComputedAt: string | null;
}

/** absencePercent is the share of missed classes, not an attendance rate. */
export interface CourseStatus {
  lesson: string;
  grade: number | null;
  letterGrade: string | null;
  credits: number | null;
  absencePercent: number | null;
  riskLevel: ApiRiskLevel;
}

/** One part of the risk score, largest first. */
export interface RiskDriver {
  metric: 'ABSENCE' | 'CURRENT_GRADE' | 'GPA';
  level: ApiRiskLevel;
  /** Points of the 0..100 risk score that come from this part */
  points: number;
  /** Highest absence %, this term's average grade, or the cumulative GPA */
  value: number;
  /** The course behind it (most absences / lowest grade); null for GPA */
  course: string | null;
  courseValue: number | null;
  warn: number;
  crit: number;
}

export interface RiskPoint {
  computedAt: string;
  score: number;
  level: ApiRiskLevel;
}

export interface AcademicAlert {
  id: string;
  relatedStudentId: string | null;
  title: string;
  message: string;
  alertType: string;
  severity: string;
  isRead: boolean;
  createdAt: string;
}

export interface StudentDashboard {
  student: StudentSummary;
  sdu: SduStatus;
  currentPeriod: Period | null;
  courses: CourseStatus[];
  riskHistory: RiskPoint[];
  alerts: AcademicAlert[];
  fetchedAt: string | null;
  riskDrivers: RiskDriver[];
  /** Scores where the overall level becomes medium and high under the current formula; missing from older servers. */
  riskLevels?: RiskLevels | null;
}

export interface RiskLevels {
  medium: number;
  high: number;
}

export interface Grade {
  year: number;
  term: number;
  lesson: string;
  grade: number | null;
  letterGrade: string | null;
  credits: number | null;
  ects: number | null;
  pfGrade: string | null;
  finGrade: number | null;
}

export interface Absence {
  year: number;
  term: number;
  lesson: string;
  absencePercent: number | null;
}

export interface ScheduleEntry {
  courseCode: string | null;
  courseName: string | null;
  section: string | null;
  lessonType: string | null;
  dayOfWeek: string | null;
  startTime: string | null;
  endTime: string | null;
  room: string | null;
  building: string | null;
  teacher: string | null;
  isOnline: boolean | null;
}

export interface TranscriptRecord {
  semester: number | null;
  courseCode: string;
  courseName: string | null;
  credits: number | null;
  ects: number | null;
  grade: string | null;
  gradePercent: number | null;
  letterGrade: string | null;
  gradePoint: number | null;
  traditionalGrade: string | null;
}

export interface CurriculumCourse {
  semester: number | null;
  courseCode: string;
  courseName: string | null;
  credits: number | null;
  ects: number | null;
  passed: boolean | null;
  courseType: string | null;
  electiveGroup: string | null;
  requisites: string | null;
  status: string | null;
}

export interface SyncResult {
  status: SyncStatus;
  warnings: string[];
  finishedAt: string;
}

/** One row of the advisor's student list (US16). */
export interface AdvisorStudent {
  id: string;
  fullName: string;
  sduStudentId: string | null;
  program: string | null;
  cumulativeGpa: number | null;
  riskScore: number | null;
  riskLevel: ApiRiskLevel;
  /** Null while the score has never been calculated. */
  riskComputedAt: string | null;
  /** The largest part of the score; null when no part has data. */
  mainFactor: { metric: 'ABSENCE' | 'CURRENT_GRADE' | 'GPA'; points: number; course: string | null; value: number | null } | null;
  trend: 'RISING' | 'FALLING' | 'FLAT' | null;
  sduStatus: SduConnectionStatus | null;
  lastSyncAt: string | null;
  lastSuccessAt: string | null;
  /** The SDU connection does not work or a dataset failed, so the data may be old. */
  isDataStale: boolean;
  /** Interventions (US19) not resolved yet. */
  openInterventionCount: number;
}

/** An advisor's logged follow-up with a student (US19). */
export interface Intervention {
  id: string;
  studentId: string;
  studentName: string | null;
  advisorName: string | null;
  note: string;
  status: 'OPEN' | 'RESOLVED';
  outcome: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdviseeQuery extends PageParams {
  search?: string;
  level?: ApiRiskLevel;
  isDataStale?: boolean;
  sort?: 'risk' | 'name';
}

export interface AlertQuery extends PageParams {
  /** false: only unread alerts; left out: all. */
  isRead?: boolean;
}

export type AbsenceStatus = 'OK' | 'WARNING' | 'CRITICAL';

export interface AbsenceLimitCourse {
  lesson: string;
  absencePercent: number;
  status: AbsenceStatus;
  /** Percentage points left before the critical limit. */
  remainingPercent: number;
  /** Share of the critical limit already used, 0..100. */
  usedPercent: number;
}

export interface AbsenceLimits {
  warnPercent: number;
  criticalPercent: number;
  period: Period | null;
  courses: AbsenceLimitCourse[];
  fetchedAt: string | null;
}

export interface CourseDetail {
  lesson: string;
  year: number;
  term: number;
  grade: Grade | null;
  absencePercent: number | null;
  absenceStatus: AbsenceStatus | null;
  absenceLimitPercent: number;
  riskLevel: ApiRiskLevel;
  schedule: ScheduleEntry[];
  studyPlan: CurriculumCourse | null;
  fetchedAt: string | null;
}

export interface CourseRef {
  lesson: string;
  year?: number;
  term?: number;
}
