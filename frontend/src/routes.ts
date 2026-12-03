import type { CourseRef, Role } from './types';
import { SDU_COMPLETE_PATH } from './utils/sdu';

/** Every page's URL. One place, so links, guards and the sidebar cannot drift apart. */
export const paths = {
  login: '/login',
  sduComplete: SDU_COMPLETE_PATH,
  notifications: '/notifications',
  settings: '/settings',

  studentHome: '/student',
  studentCourses: '/student/courses',
  studentAbsenceLimits: '/student/absence-limits',
  studentSchedule: '/student/schedule',
  studentRecord: '/student/record',
  studentAssistant: '/student/assistant',

  advisorHome: '/advisor',
  advisorStudents: '/advisor/students',
  advisorFollowUps: '/advisor/interventions',

  adminHome: '/admin',
  adminStudents: '/admin/students',
  adminStaff: '/admin/staff',
  adminRiskFormula: '/admin/risk-formula',
} as const;

const homeByRole: Record<Role, string> = {
  student: paths.studentHome,
  advisor: paths.advisorHome,
  admin: paths.adminHome,
};

export function homePath(role: Role): string {
  return homeByRole[role];
}

/** The role that owns a path, or null for pages every signed-in role has (settings, notifications). */
export function roleOfPath(pathname: string): Role | null {
  for (const role of ['student', 'advisor', 'admin'] as const) {
    const home = homeByRole[role];
    if (pathname === home || pathname.startsWith(`${home}/`)) return role;
  }
  return null;
}

/** Notifications are for students and advisors; admins have none. */
export function canOpen(role: Role, pathname: string): boolean {
  const owner = roleOfPath(pathname);
  if (owner) return owner === role;
  if (pathname === paths.notifications) return role !== 'admin';
  return true;
}

/** After signing in: back to the page the user wanted, if their role may open it, otherwise their home. */
export function afterLoginPath(role: Role, from: string | undefined): string {
  return from && canOpen(role, from.split('?')[0]) ? from : homePath(role);
}

/**
 * A course page URL. The name goes into the path, encoded once; year and term always go along because a name
 * alone can match the same course in several terms.
 */
export function courseUrl(ref: CourseRef): string {
  return courseUrlUnder(paths.studentCourses, ref);
}

/** A course page of an advisor's student. */
export function advisorCourseUrl(studentId: string, ref: CourseRef): string {
  return courseUrlUnder(advisorStudentUrl(studentId, 'courses'), ref);
}

function courseUrlUnder(base: string, ref: CourseRef): string {
  const query = new URLSearchParams();
  if (ref.year != null) query.set('year', String(ref.year));
  if (ref.term != null) query.set('term', String(ref.term));
  const search = query.toString();
  return `${base}/${encodeURIComponent(ref.lesson)}${search ? `?${search}` : ''}`;
}

/**
 * Reads a course back from the raw (still encoded) path and query. React Router decodes path params again after
 * the browser did, which turns a literal "%2F" in a name into "/", so the segment is decoded here exactly once.
 */
export function courseRefFromLocation(pathname: string, search: string, base: string = paths.studentCourses): CourseRef | null {
  if (!pathname.startsWith(`${base}/`)) return null;
  const segment = pathname.slice(base.length + 1);
  if (!segment || segment.includes('/')) return null;
  let lesson: string;
  try {
    lesson = decodeURIComponent(segment);
  } catch {
    return null;
  }
  const query = new URLSearchParams(search);
  return { lesson, year: toInteger(query.get('year')), term: toInteger(query.get('term')) };
}

function toInteger(value: string | null): number | undefined {
  if (value == null || !/^\d+$/.test(value)) return undefined;
  return Number(value);
}

export const advisorStudentTabs = ['overview', 'courses', 'schedule', 'record', 'interventions', 'assistant'] as const;
// Tab names before the redesign, so old links and bookmarks still open the right tab
const LEGACY_ADVISOR_TABS: Record<string, AdvisorStudentTab> = { grades: 'courses', transcript: 'record' };
export type AdvisorStudentTab = typeof advisorStudentTabs[number];

export function advisorStudentUrl(studentId: string, tab: AdvisorStudentTab = 'overview'): string {
  const base = `${paths.advisorStudents}/${encodeURIComponent(studentId)}`;
  return tab === 'overview' ? base : `${base}/${tab}`;
}

export function toAdvisorStudentTab(value: string | undefined): AdvisorStudentTab | null {
  if (value === undefined) return 'overview';
  if (value in LEGACY_ADVISOR_TABS) return LEGACY_ADVISOR_TABS[value];
  return (advisorStudentTabs as readonly string[]).includes(value) ? value as AdvisorStudentTab : null;
}
