import { useCallback, useState } from 'react';
import type { Role, Page, CourseRef } from './types';
import { Shell } from './components/Shell';
import { Login } from './pages/Login';
import { SduComplete } from './pages/SduComplete';
import { toDesignRole, SDU_COMPLETE_PATH } from './utils';
import { ThemeProvider, AuthProvider } from './context';
import { useAuth } from './context/useAuth';
import { useTheme } from './context/useTheme';
import { AppToaster } from './components/AppToaster';
import {
  StudentDashboard, StudentGrades,
  StudentTranscript, StudentAlerts
} from './pages/StudentPages';
import { CourseDetailPage, AbsenceTracker } from './pages/CoursePages';
import { StudentSchedule } from './pages/SchedulePage';
import { SettingsPage } from './pages/SettingsPage';
import {
  AdvisorDashboard, AdvisorStudentDetail, AdvisorAlerts
} from './pages/AdvisorPages';
import {
  AdminOverview, UserManagement, StudentManagement, RiskSettings
} from './pages/AdminPages';

const defaultPages: Record<Role, Page> = {
  student: 'student-dashboard',
  advisor: 'advisor-dashboard',
  admin: 'admin-overview',
};

function AppContent() {
  const { user, isLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';

  const role: Role | null = user?.role ? toDesignRole(user.role) : null;

  const [page, setPage] = useState<Page>('login');
  const activePage: Page = role && page === 'login' ? defaultPages[role] : page;

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<CourseRef | null>(null);
  const [completingSdu, setCompletingSdu] = useState(() => window.location.pathname === SDU_COMPLETE_PATH);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleSduDone = useCallback((result: { role: Role } | { error: string }) => {
    setCompletingSdu(false);
    if ('error' in result) {
      setLoginError(result.error);
      setPage('login');
    } else {
      setLoginError(null);
      setPage(defaultPages[result.role]);
    }
  }, []);

  function handleLogin(r: Role) {
    setLoginError(null);
    setPage(defaultPages[r]);
  }

  function handleLogout() {
    logout();
    setSelectedStudentId(null);
    setPage('login');
  }

  function navigate(p: Page) {
    setPage(p);
  }

  function openCourse(ref: CourseRef) {
    setSelectedCourse(ref);
    setPage('student-course');
  }

  function openStudent(id: string) {
    setSelectedStudentId(id);
    setPage('advisor-student-detail');
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-fg-muted text-sm tracking-wide">
        Loading SPMS...
      </div>
    );
  }

  if (completingSdu) {
    return <SduComplete dark={dark} onToggleDark={toggleTheme} onDone={handleSduDone} />;
  }

  if (!role) {
    return <Login onLogin={handleLogin} dark={dark} onToggleDark={toggleTheme} initialError={loginError} />;
  }

  return (
    <Shell
      role={role}
      page={activePage}
      onNavigate={navigate}
      onLogout={handleLogout}
      dark={dark}
      onToggleDark={toggleTheme}
    >
      <PageContent
        page={activePage}
        role={role}
        onNavigate={navigate}
        selectedStudentId={selectedStudentId}
        onOpenStudent={openStudent}
        selectedCourse={selectedCourse}
        onOpenCourse={openCourse}
      />
    </Shell>
  );
}

function PageContent({
  page,
  role,
  onNavigate,
  selectedStudentId,
  onOpenStudent,
  selectedCourse,
  onOpenCourse,
}: {
  page: Page;
  role: Role;
  onNavigate: (p: Page) => void;
  selectedStudentId: string | null;
  onOpenStudent: (id: string) => void;
  selectedCourse: CourseRef | null;
  onOpenCourse: (ref: CourseRef) => void;
}) {
  switch (page) {
    // Student
    case 'student-dashboard': return <StudentDashboard onNavigate={onNavigate} onOpenCourse={onOpenCourse} />;
    case 'student-grades': return <StudentGrades onOpenCourse={onOpenCourse} />;
    case 'student-absences': return <AbsenceTracker onOpenCourse={onOpenCourse} />;
    case 'student-course':
      return <CourseDetailPage course={selectedCourse} onNavigate={onNavigate} onBack={() => onNavigate('student-grades')} />;
    case 'student-schedule': return <StudentSchedule />;
    case 'student-transcript': return <StudentTranscript />;
    case 'student-alerts': return <StudentAlerts />;

    // Advisor
    case 'advisor-dashboard': return <AdvisorDashboard onOpenStudent={onOpenStudent} />;
    case 'advisor-student-detail':
      return <AdvisorStudentDetail studentId={selectedStudentId} onBack={() => onNavigate('advisor-dashboard')} />;
    case 'advisor-alerts': return <AdvisorAlerts onOpenStudent={onOpenStudent} />;

    // Admin
    case 'admin-overview': return <AdminOverview />;
    case 'admin-users': return <UserManagement />;
    case 'admin-students': return <StudentManagement />;
    case 'admin-risk-settings': return <RiskSettings />;

    case 'settings': return <SettingsPage role={role} />;

    default: return <div className="text-fg-muted p-6">Page not found.</div>;
  }
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppToaster />
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
