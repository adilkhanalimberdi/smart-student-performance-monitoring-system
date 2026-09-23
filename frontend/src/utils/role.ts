import type { Role, UserRole } from '../types';

export function toDesignRole(role?: UserRole | string | null): Role {
  if (!role) return 'student';
  const lower = role.toLowerCase();
  if (lower === 'admin' || lower === 'teacher' || lower === 'advisor' || lower === 'student') {
    return lower as Role;
  }
  return 'student';
}
