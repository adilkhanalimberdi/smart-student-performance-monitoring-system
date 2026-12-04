import type { CourseRef, Role } from './types';
import { SDU_COMPLETE_PATH } from './utils/sdu';

/**
 * Every page's URL. One place, so links, guards and the sidebar cannot drift apart. The role comes from the token, so it
 * is not part of the path (D33): `/` is each role's home and `/students` is the advisor's caseload or the admin's list.
 */
export const paths = {
  login: '/login',
  sduComplete: SDU_COMPLETE_PATH,
  home: '/',
  notifications: '/notifications',
  settings: '/settings',

  courses: '/courses',
  schedule: '/schedule',
  record: '/record',
  assistant: '/assistant',

  students: '/students',
  followUps: '/follow-ups',

  staff: '/staff',
  riskFormula: '/risk-formula',
} as const;

/** Top-level pages each role may open; a page below one of them (a course, a student) belongs to it. */
const pagesByRole: Record<Role, readonly string[]> = {
  student: [paths.courses, paths.schedule, paths.record, paths.assistant, paths.notifications, paths.settings],
  advisor: [paths.students, paths.followUps, paths.notifications, paths.settings],
  admin: [paths.students, paths.staff, paths.riskFormula, paths.settings],
};

// Pages a role may open without the pages below them: the admin manages the student list, a student's own pages are the advisor's
const listOnlyByRole: Record<Role, readonly string[]> = { student: [], advisor: [], admin: [paths.students] };

const ALL_PAGES = [...new Set(Object.values(pagesByRole).flat())];

function isUnder(pathname: string, page: string): boolean {
  return pathname === page || pathname.startsWith(`${page}/`);
}

/** Whether a menu item is the current page: Home only on itself, any other item also on the pages below it. */
export function isNavItemActive(item: { to: string; alsoActiveUnder?: string }, pathname: string): boolean {
  if (item.alsoActiveUnder && isUnder(pathname, item.alsoActiveUnder)) return true;
  return item.to === paths.home ? pathname === paths.home : isUnder(pathname, item.to);
}

/**
 * Whether a role may open a path. The home page belongs to everyone, and an address no role owns is let through, so a
 * mistyped link shows Not Found instead of quietly landing on Home.
 */
export function canOpen(role: Role, pathname: string): boolean {
  if (pathname === paths.home) return true;
  if (!ALL_PAGES.some(page => isUnder(pathname, page))) return true;
  return pagesByRole[role].some(page => listOnlyByRole[role].includes(page) ? pathname === page : isUnder(pathname, page));
}

/** After signing in: back to the page the user wanted, if their role may open it, otherwise their home. */
export function afterLoginPath(role: Role, from: string | undefined): string {
  if (!from) return paths.home;
  const [pathname, search = ''] = from.split('?');
  const current = legacyPath(pathname) ?? pathname;
  return canOpen(role, current) ? `${current}${search ? `?${search}` : ''}` : paths.home;
}

// Paths before D33, longest first, each with its new place
const LEGACY_PREFIXES: [string, string][] = [
  ['/student/absence-limits', paths.courses],
  ['/student/courses', paths.courses],
  ['/student/schedule', paths.schedule],
  ['/student/record', paths.record],
  ['/student/assistant', paths.assistant],
  ['/student', paths.home],
  ['/advisor/interventions', paths.followUps],
  ['/advisor/students', paths.students],
  ['/advisor', paths.home],
  ['/admin/students', paths.students],
  ['/admin/staff', paths.staff],
  ['/admin/risk-formula', paths.riskFormula],
  ['/admin', paths.home],
];

/**
 * The current address of a path from before D33, so bookmarks and old links keep working; null when the path is not an old
 * one. The rest of the path stays as it was (still encoded), so a course name survives the move.
 */
export function legacyPath(pathname: string): string | null {
  for (const [old, current] of LEGACY_PREFIXES) {
    if (pathname === old || pathname === `${old}/`) return current;
    if (pathname.startsWith(`${old}/`)) {
      // Absence limits had no pages below it
      if (old === '/student/absence-limits') return current;
      return `${current === paths.home ? '' : current}${pathname.slice(old.length)}`;
    }
  }
  return null;
}

/**
 * A course page URL. The name goes into the path, encoded once; year and term always go along because a name
 * alone can match the same course in several terms.
 */
export function courseUrl(ref: CourseRef): string {
  return courseUrlUnder(paths.courses, ref);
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
export function courseRefFromLocation(pathname: string, search: string, base: string = paths.courses): CourseRef | null {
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

export const advisorStudentTabs = ['overview', 'courses', 'schedule', 'record', 'follow-ups', 'assistant'] as const;
// Tab names before the redesign, so old links and bookmarks still open the right tab
const LEGACY_ADVISOR_TABS: Record<string, AdvisorStudentTab> = { grades: 'courses', transcript: 'record', interventions: 'follow-ups' };
export type AdvisorStudentTab = typeof advisorStudentTabs[number];

export function advisorStudentUrl(studentId: string, tab: AdvisorStudentTab = 'overview'): string {
  const base = `${paths.students}/${encodeURIComponent(studentId)}`;
  return tab === 'overview' ? base : `${base}/${tab}`;
}

export function toAdvisorStudentTab(value: string | undefined): AdvisorStudentTab | null {
  if (value === undefined) return 'overview';
  if (value in LEGACY_ADVISOR_TABS) return LEGACY_ADVISOR_TABS[value];
  return (advisorStudentTabs as readonly string[]).includes(value) ? value as AdvisorStudentTab : null;
}
