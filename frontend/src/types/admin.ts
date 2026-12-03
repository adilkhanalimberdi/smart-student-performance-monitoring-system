import type { PageParams } from './api';
import type { ApiRiskLevel, SduConnectionStatus, SyncStatus, SduDataset } from './student';

export interface AdminOverviewStats {
  studentCount: number;
  advisorCount: number;
  adminCount: number;
  activeAccountsCount: number;
  totalAccountsCount: number;
  sduConnectedCount: number;
  sduReconnectNeededCount: number;
  syncFailedCount: number;
  /** Connected, but SDU access ends within 7 days */
  sduExpiringSoonCount: number;
  unassignedStudentsCount: number;
  highRiskStudentsCount: number;
  mediumRiskStudentsCount: number;
}

export type AdminUserRole = 'STUDENT' | 'ADVISOR' | 'ADMIN';

export interface AdminUser {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  role: AdminUserRole;
  isActive: boolean;
  createdAt: string;
}

export interface AdminStudent {
  id: string;
  fullName: string;
  sduStudentId: string | null;
  email: string | null;
  program: string | null;
  advisorId: string | null;
  advisorName: string | null;
  cumulativeGpa: number | null;
  riskScore: number | null;
  riskLevel: ApiRiskLevel;
  isActive: boolean;
  sduStatus: SduConnectionStatus | null;
  lastSyncAt: string | null;
  lastSyncStatus: SyncStatus | null;
  /** Error code of every dataset that is failing. */
  datasetErrors: Partial<Record<SduDataset, string>>;
  syncing: boolean;
  lastSuccessAt: string | null;
  failedDatasets: SduDataset[];
  sduExpiresAt: string | null;
  sduExpiresSoon: boolean;
}

export interface AdminRiskConfig {
  absenceWeight: number;
  gradeWeight: number;
  gpaWeight: number;
  mediumThreshold: number;
  highThreshold: number;
  absenceWarn: number;
  absenceCrit: number;
  gradeWarn: number;
  gradeCrit: number;
  gpaWarn: number;
  gpaCrit: number;
  updatedAt: string | null;
  updatedBy: string;
  /** Students rescored with the new formula; only in the answer to a save */
  recalculatedStudents?: number | null;
}

/** Staff accounts only; students sign in with SDU. */
export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: Exclude<AdminUserRole, 'STUDENT'>;
}

export type UpdateRiskConfigPayload = Omit<AdminRiskConfig, 'updatedAt' | 'updatedBy'>;

/** A freshly generated password, shown once. */
export interface AdminPasswordReset {
  username: string;
  password: string;
}

export interface AdminUserQuery extends PageParams {
  search?: string;
  role?: AdminUserRole;
  isActive?: boolean;
}

export interface AdminStudentQuery extends PageParams {
  search?: string;
  advisorId?: string;
  /** false: only students without an advisor. */
  hasAdvisor?: boolean;
  /** A connection status, or NONE for never connected. */
  sduStatus?: SduConnectionStatus | 'NONE';
  /** Connected students whose SDU access ends within 7 days. */
  isExpiringSoon?: boolean;
  /** Students whose last sync failed. */
  hasFailedSync?: boolean;
  sort?: 'risk' | 'name';
}
