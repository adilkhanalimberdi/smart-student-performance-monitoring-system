import type { AdminUserRole } from '../../types';

export const ROLE_NAMES: Record<AdminUserRole, string> = { STUDENT: 'Student', ADVISOR: 'Advisor', ADMIN: 'Administrator' };
export const ROLE_FILTERS = [['all', 'All'], ['ADVISOR', 'Advisors'], ['ADMIN', 'Administrators'], ['STUDENT', 'Students']] as const;

/** The headline count: by the chosen role when only a role is picked, "match" once a search narrows it. */
export function staffHeadline(total: number, role: 'all' | AdminUserRole, isSearching: boolean): string {
  const noun = role === 'all' ? ['account', 'accounts'] : [ROLE_NAMES[role].toLowerCase(), ROLE_FILTERS.find(([value]) => value === role)![1].toLowerCase()];
  const counted = `${total} ${total === 1 ? noun[0] : noun[1]}`;
  if (!isSearching) return `${counted}.`;
  return `${counted} ${total === 1 ? 'matches' : 'match'}.`;
}
