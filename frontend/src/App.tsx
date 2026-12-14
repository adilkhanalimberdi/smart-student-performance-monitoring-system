import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from './types';
import { Shell } from './components/Shell';
import { Login } from './pages/Login';
import { SduComplete, type SduCompleteResult } from './pages/SduComplete';
import { NotFound } from './pages/NotFound';
import { toDesignRole } from './utils';
import { ThemeProvider, AuthProvider } from './context';
import { useAuth } from './context/useAuth';
import { useTheme } from './context/useTheme';
import { AppToaster } from './components/AppToaster';
import { Intro } from './components/Intro';
import { afterLoginPath, legacyPath, paths } from './routes';
import { StudentTour } from './components/StudentTour';
import { RoleGuard, type LoginState } from './components/RoleGuard';
import { PageSkeleton } from './components/skeleton';
import { HomeSkeleton } from './components/HomeSkeleton';
import { PageLoadBoundary } from './components/PageLoadBoundary';

// Pages load with their route (handoff §7.6): login and the frame are in the first bundle, every page is its own chunk
const pageModules = {
  studentHomePage: () => import('./pages/student/StudentHome'),
  studentCoursesPage: () => import('./pages/student/StudentCourses'),
  coursePages: () => import('./pages/CoursePages'),
  schedulePage: () => import('./pages/SchedulePage'),
  studentRecordPage: () => import('./pages/student/StudentRecord'),
  notificationsPage: () => import('./pages/Notifications'),
  assistantPage: () => import('./pages/AssistantPage'),
  followUpsPage: () => import('./pages/advisor/Interventions'),
  advisorStudentsPage: () => import('./pages/advisor/Students'),
  advisorPages: () => import('./pages/AdvisorPages'),
  adminOverviewPage: () => import('./pages/admin/Overview'),
  adminStaffPage: () => import('./pages/admin/Staff'),
  adminStudentsPage: () => import('./pages/admin/Students'),
  riskFormulaPage: () => import('./pages/admin/RiskFormula'),
  settingsPage: () => import('./pages/SettingsPage'),
};

// The pages each role can open; fetched while the browser is idle after sign-in, so the first visit to each is instant too
const pagesByRole: Record<Role, (keyof typeof pageModules)[]> = {
  student: ['studentHomePage', 'studentCoursesPage', 'coursePages', 'schedulePage', 'studentRecordPage', 'notificationsPage', 'assistantPage', 'settingsPage'],
  advisor: ['advisorStudentsPage', 'advisorPages', 'coursePages', 'followUpsPage', 'notificationsPage', 'settingsPage'],
  admin: ['adminOverviewPage', 'adminStudentsPage', 'adminStaffPage', 'riskFormulaPage', 'settingsPage'],
};

function usePrefetchPages(role: Role | null) {
  useEffect(() => {
    if (!role) return;
    const prefetch = () => pagesByRole[role].forEach(page => {
      pageModules[page]().catch(err => console.warn(`Prefetching the ${page} chunk failed`, err));
    });
    // Safari has no requestIdleCallback; a short delay keeps the current page first there
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(prefetch);
      return () => window.cancelIdleCallback(handle);
    }
    const timer = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(timer);
  }, [role]);
}

const StudentHome = lazy(() => pageModules.studentHomePage().then(m => ({ default: m.StudentHome })));
const StudentCourses = lazy(() => pageModules.studentCoursesPage().then(m => ({ default: m.StudentCourses })));
const CourseDetailPage = lazy(() => pageModules.coursePages().then(m => ({ default: m.CourseDetailPage })));
const AdvisorCoursePage = lazy(() => pageModules.coursePages().then(m => ({ default: m.AdvisorCoursePage })));
const StudentSchedule = lazy(() => pageModules.schedulePage().then(m => ({ default: m.StudentSchedule })));
const StudentRecord = lazy(() => pageModules.studentRecordPage().then(m => ({ default: m.StudentRecord })));
const StudentAlerts = lazy(() => pageModules.notificationsPage().then(m => ({ default: m.StudentAlerts })));
const StudentAssistantPage = lazy(() => pageModules.assistantPage().then(m => ({ default: m.StudentAssistantPage })));
const FollowUpsPage = lazy(() => pageModules.followUpsPage().then(m => ({ default: m.FollowUpsPage })));
const AdvisorDashboard = lazy(() => pageModules.advisorStudentsPage().then(m => ({ default: m.AdvisorDashboard })));
const AdvisorStudentDetail = lazy(() => pageModules.advisorPages().then(m => ({ default: m.AdvisorStudentDetail })));
const AdvisorAlerts = lazy(() => pageModules.advisorPages().then(m => ({ default: m.AdvisorAlerts })));
const AdminOverview = lazy(() => pageModules.adminOverviewPage().then(m => ({ default: m.AdminOverview })));
const UserManagement = lazy(() => pageModules.adminStaffPage().then(m => ({ default: m.UserManagement })));
const StudentManagement = lazy(() => pageModules.adminStudentsPage().then(m => ({ default: m.StudentManagement })));
const RiskSettings = lazy(() => pageModules.riskFormulaPage().then(m => ({ default: m.RiskSettings })));
const SettingsPage = lazy(() => pageModules.settingsPage().then(m => ({ default: m.SettingsPage })));

interface ThemeProps {
  dark: boolean;
  onToggleDark: () => void;
}

function LoginRoute({ role, username, dark, onToggleDark }: ThemeProps & { role: Role | null; username?: string }) {
  const state = useLocation().state as LoginState | null;
  if (role) {
    // Another person signing in after a session expired goes home, not to the previous user's page
    const from = state?.fromUser && state.fromUser !== username ? undefined : state?.from;
    return <Navigate to={afterLoginPath(role, from)} replace />;
  }
  return <Login dark={dark} onToggleDark={onToggleDark} initialError={state?.error ?? null} />;
}

/** The page of a role: the same URL shows each role its own page. */
function byRole(role: Role, pages: Record<Role, React.ReactNode>) {
  return pages[role];
}

/** Moves to `to` with the current query string. */
function RedirectKeepingQuery({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}

/** An address from before D33, moved to where that page lives now. */
function LegacyRedirect() {
  const { pathname, search, state } = useLocation();
  return <Navigate to={`${legacyPath(pathname) ?? paths.home}${search}`} replace state={state} />;
}

/** Every signed-in page, inside the app shell. */
function SignedInLayout({ role, username, previousUser, dark, onToggleDark }: ThemeProps & { role: Role | null; username?: string; previousUser?: string }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  usePrefetchPages(role);
  return (
    <RoleGuard role={role} previousUser={previousUser}>
      {role && (
        <Shell role={role} onLogout={() => navigate(paths.login, { replace: true })} dark={dark} onToggleDark={onToggleDark}>
          {/* Keyed by page, so moving to another page clears a failure */}
          <PageLoadBoundary key={pathname}>
            {/* A new element for every page, so each page rises in as it opens */}
            <div className="page-enter">
            <Suspense fallback={role === 'student' && pathname === paths.home ? <HomeSkeleton /> : <PageSkeleton label="Loading page..." />}>
              <Outlet />
            </Suspense>
            </div>
          </PageLoadBoundary>
          {role === 'student' && username && <StudentTour key={username} username={username} />}
        </Shell>
      )}
    </RoleGuard>
  );
}

/**
 * While the session is checked: the signed-in frame (sidebar, phone bar, page column) with a page skeleton, so nothing
 * moves when the Shell takes over; the sign-in pages get only their background, as they share none of that frame.
 */
export function FirstLoad() {
  const { pathname } = useLocation();
  const status = <span className="sr-only">Loading SPMS...</span>;
  if (pathname === paths.login || pathname === paths.sduComplete) {
    return <div role="status" className="min-h-screen bg-bg">{status}</div>;
  }
  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <div aria-hidden className="hidden lg:block h-screen border-r border-line" />
      <div aria-hidden className="lg:hidden h-14 border-b border-line" />
      <div className="w-full max-w-[1180px] mx-auto px-4 sm:px-8 lg:px-14 pt-6 lg:pt-8"><PageSkeleton label="Loading SPMS..." /></div>
    </div>
  );
}

function AppRoutes() {
  const { user, isLoading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const dark = theme === 'dark';
  const role: Role | null = user?.role ? toDesignRole(user.role) : null;
  // Remembered after the session ends, so a page saved for the login redirect belongs to this user only
  const [lastUsername, setLastUsername] = useState<string | undefined>(user?.username);
  if (user?.username && user.username !== lastUsername) {
    setLastUsername(user.username);
  }

  const handleSduDone = useCallback((result: SduCompleteResult) => {
    if ('role' in result) {
      navigate(paths.home, { replace: true });
    } else {
      navigate(paths.login, { replace: true, state: result.error ? { error: result.error } satisfies LoginState : undefined });
    }
  }, [navigate]);

  if (isLoading) return <FirstLoad />;

  return (
    <Routes>
      <Route path={paths.sduComplete} element={<SduComplete dark={dark} onToggleDark={toggleTheme} onDone={handleSduDone} />} />
      <Route path={paths.login} element={<LoginRoute role={role} username={user?.username} dark={dark} onToggleDark={toggleTheme} />} />

      <Route element={<SignedInLayout role={role} username={user?.username} previousUser={lastUsername} dark={dark} onToggleDark={toggleTheme} />}>
        <Route index element={role ? byRole(role, { student: <StudentHome />, advisor: <AdvisorDashboard />, admin: <AdminOverview /> }) : null} />

        <Route path={paths.courses} element={<StudentCourses />} />
        <Route path={`${paths.courses}/:lesson`} element={<CourseDetailPage />} />
        <Route path={paths.schedule} element={<StudentSchedule />} />
        <Route path={paths.record} element={<StudentRecord />} />
        <Route path={paths.assistant} element={<StudentAssistantPage />} />

        {/* The advisor's caseload is their home; the admin manages every student here */}
        <Route path={paths.students} element={role === 'admin' ? <StudentManagement /> : <RedirectKeepingQuery to={paths.home} />} />
        <Route path={paths.followUps} element={<FollowUpsPage />} />
        <Route path={`${paths.students}/:studentId/courses/:lesson`} element={<AdvisorCoursePage />} />
        <Route path={`${paths.students}/:studentId/:tab?`} element={<AdvisorStudentDetail />} />

        <Route path={paths.staff} element={<UserManagement />} />
        <Route path={paths.riskFormula} element={<RiskSettings />} />

        <Route path={paths.notifications} element={role === 'advisor' ? <AdvisorAlerts /> : <StudentAlerts />} />
        <Route path={paths.settings} element={role ? <SettingsPage role={role} /> : null} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Paths from before D33 move with their query, so bookmarks and old links keep working; the guard runs after */}
      {['/student/*', '/advisor/*', '/admin/*'].map(path => <Route key={path} path={path} element={<LegacyRedirect />} />)}
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppToaster />
        <Intro />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
