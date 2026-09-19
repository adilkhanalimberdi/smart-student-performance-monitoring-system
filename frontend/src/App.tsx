import { useState } from 'react';
import type { Role, Page } from './types';
import { Shell } from './components/Shell';
import { Login } from './pages/Login';
import { toDesignRole } from './utils';
import { ThemeProvider, AuthProvider } from './context';
import { useAuth } from './context/useAuth';
import { useTheme } from './context/useTheme';
import { AppToaster } from './components/AppToaster';
import {
  StudentDashboard, StudentCourses, StudentCourseDetail,
  StudentAttendance, StudentTranscript, StudentAlerts
} from './pages/StudentPages';
import {
  TeacherDashboard, OfferingDetail, Gradebook,
  AttendanceMarking, TeacherRiskView
} from './pages/TeacherPages';
import {
  AdvisorDashboard, AdvisorStudentDetail,
  Interventions, AdvisorAlerts
} from './pages/AdvisorPages';
import {
  AdminOverview, UserManagement, CreateUser,
  CourseCatalog, CourseOfferings, RiskSettings
} from './pages/AdminPages';

const defaultPages: Record<Role, Page> = {
  student: 'student-dashboard',
  teacher: 'teacher-dashboard',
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

  const [teacherOfferingId, setTeacherOfferingId] = useState<string | null>(null);

  function handleLogin(r: Role) {
    setPage(defaultPages[r]);
  }

  function handleLogout() {
    logout();
    setTeacherOfferingId(null);
    setPage('login');
  }

  function navigate(p: Page) {
    setPage(p);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg text-fg-muted text-sm tracking-wide">
        Loading SPMS...
      </div>
    );
  }

  if (!role) {
    return <Login onLogin={handleLogin} dark={dark} onToggleDark={toggleTheme} />;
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
        role={role}
        page={activePage}
        onNavigate={navigate}
        teacherOfferingId={teacherOfferingId}
        onSelectTeacherOffering={setTeacherOfferingId}
      />
    </Shell>
  );
}

function PageContent({
  role,
  page,
  onNavigate,
  teacherOfferingId,
  onSelectTeacherOffering,
}: {
  role: Role;
  page: Page;
  onNavigate: (p: Page) => void;
  teacherOfferingId: string | null;
  onSelectTeacherOffering: (id: string) => void;
}) {
  // Suppress unused parameter warning for role if needed
  void role;

  switch (page) {
    // Student
    case 'student-dashboard': return <StudentDashboard onNavigate={onNavigate} />;
    case 'student-courses': return <StudentCourses onNavigate={onNavigate} />;
    case 'student-course-detail': return <StudentCourseDetail />;
    case 'student-attendance': return <StudentAttendance />;
    case 'student-transcript': return <StudentTranscript />;
    case 'student-alerts': return <StudentAlerts />;

    // Teacher
    case 'teacher-dashboard':
      return <TeacherDashboard onNavigate={onNavigate} onSelectOffering={onSelectTeacherOffering} />;
    case 'teacher-offering-detail':
      return <OfferingDetail offeringId={teacherOfferingId} onNavigate={onNavigate} onSelectOffering={onSelectTeacherOffering} />;
    case 'teacher-gradebook':
      return <Gradebook offeringId={teacherOfferingId} onSelectOffering={onSelectTeacherOffering} />;
    case 'teacher-attendance':
      return <AttendanceMarking offeringId={teacherOfferingId} onSelectOffering={onSelectTeacherOffering} />;
    case 'teacher-risk-view':
      return <TeacherRiskView offeringId={teacherOfferingId} onSelectOffering={onSelectTeacherOffering} />;

    // Advisor
    case 'advisor-dashboard': return <AdvisorDashboard onNavigate={onNavigate} />;
    case 'advisor-student-detail': return <AdvisorStudentDetail onNavigate={onNavigate} />;
    case 'advisor-interventions': return <Interventions />;
    case 'advisor-alerts': return <AdvisorAlerts />;

    // Admin
    case 'admin-overview': return <AdminOverview />;
    case 'admin-users': return <UserManagement onCreateUser={() => onNavigate('admin-create-user')} />;
    case 'admin-create-user': return <CreateUser onBack={() => onNavigate('admin-users')} />;
    case 'admin-courses': return <CourseCatalog />;
    case 'admin-offerings': return <CourseOfferings />;
    case 'admin-risk-settings': return <RiskSettings />;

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
