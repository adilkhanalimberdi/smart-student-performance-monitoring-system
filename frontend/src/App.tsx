import { useCallback, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import type { Role } from './types';
import { Shell } from './components/Shell';
import { Login } from './pages/Login';
import { SduComplete, type SduCompleteResult } from './pages/SduComplete';
import { NotFound } from './pages/NotFound';
import { StudentAssistantPage } from './pages/AssistantPage';
import { toDesignRole } from './utils';
import { ThemeProvider, AuthProvider } from './context';
import { useAuth } from './context/useAuth';
import { useTheme } from './context/useTheme';
import { AppToaster } from './components/AppToaster';
import { StudentTranscript, StudentAlerts } from './pages/StudentPages';
import { StudentCourses } from './pages/student/StudentCourses';
import { StudentHome } from './pages/student/StudentHome';
import { FollowUpsPage } from './pages/advisor/Interventions';
import { AdvisorCoursePage, CourseDetailPage } from './pages/CoursePages';
import { StudentSchedule } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import { AdvisorDashboard, AdvisorStudentDetail, AdvisorAlerts } from './pages/AdvisorPages';
import { AdminOverview, UserManagement, StudentManagement, RiskSettings } from './pages/AdminPages';
import { afterLoginPath, homePath, paths } from './routes';
import { RoleGuard, type LoginState } from './components/RoleGuard';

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

/** Every signed-in page, inside the app shell. */
function SignedInLayout({ role, previousUser, dark, onToggleDark }: ThemeProps & { role: Role | null; previousUser?: string }) {
  const navigate = useNavigate();
  return (
    <RoleGuard role={role} previousUser={previousUser}>
      {role && (
        <Shell role={role} onLogout={() => navigate(paths.login, { replace: true })} dark={dark} onToggleDark={onToggleDark}>
          <Outlet />
        </Shell>
      )}
    </RoleGuard>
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
      navigate(homePath(result.role), { replace: true });
    } else {
      navigate(paths.login, { replace: true, state: result.error ? { error: result.error } satisfies LoginState : undefined });
    }
  }, [navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-fg-muted text-sm tracking-wide">
        Loading SPMS...
      </div>
    );
  }

  return (
    <Routes>
      <Route path={paths.sduComplete} element={<SduComplete dark={dark} onToggleDark={toggleTheme} onDone={handleSduDone} />} />
      <Route path={paths.login} element={<LoginRoute role={role} username={user?.username} dark={dark} onToggleDark={toggleTheme} />} />

      <Route element={<SignedInLayout role={role} previousUser={lastUsername} dark={dark} onToggleDark={toggleTheme} />}>
        <Route index element={role ? <Navigate to={homePath(role)} replace /> : null} />

        <Route path={paths.studentHome} element={<StudentHome />} />
        <Route path={paths.studentCourses} element={<StudentCourses />} />
        <Route path={`${paths.studentCourses}/:lesson`} element={<CourseDetailPage />} />
        {/* Absence limits became part of Courses; old links still work */}
        <Route path={paths.studentAbsenceLimits} element={<Navigate to={paths.studentCourses} replace />} />
        <Route path={paths.studentSchedule} element={<StudentSchedule />} />
        <Route path={paths.studentRecord} element={<StudentTranscript />} />
        <Route path={paths.studentAssistant} element={<StudentAssistantPage />} />

        <Route path={paths.advisorHome} element={<AdvisorDashboard />} />
        <Route path={paths.advisorStudents} element={<Navigate to={paths.advisorHome} replace />} />
        <Route path={paths.advisorFollowUps} element={<FollowUpsPage />} />
        <Route path={`${paths.advisorStudents}/:studentId/courses/:lesson`} element={<AdvisorCoursePage />} />
        <Route path={`${paths.advisorStudents}/:studentId/:tab?`} element={<AdvisorStudentDetail />} />

        <Route path={paths.adminHome} element={<AdminOverview />} />
        <Route path={paths.adminStudents} element={<StudentManagement />} />
        <Route path={paths.adminStaff} element={<UserManagement />} />
        <Route path={paths.adminRiskFormula} element={<RiskSettings />} />

        <Route path={paths.notifications} element={role === 'advisor' ? <AdvisorAlerts /> : <StudentAlerts />} />
        <Route path={paths.settings} element={role ? <SettingsPage role={role} /> : null} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppToaster />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
