import type { Role, RiskLevel, UserRole } from '../types';

export function toDesignRole(role?: UserRole | string | null): Role {
  if (!role) return 'student';
  const lower = role.toLowerCase();
  if (lower === 'admin' || lower === 'advisor' || lower === 'student') {
    return lower as Role;
  }
  return 'student';
}

export function toRiskLevel(level?: string | null): RiskLevel {
  const lower = (level || 'LOW').toLowerCase();
  return lower === 'high' || lower === 'medium' ? lower : 'low';
}
