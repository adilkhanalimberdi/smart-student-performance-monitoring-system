export type Role = 'student' | 'advisor' | 'admin';
export type RiskLevel = 'low' | 'medium' | 'high';

export type Page =
  | 'login'
  | 'student-dashboard' | 'student-grades' | 'student-schedule'
  | 'student-transcript' | 'student-alerts' | 'student-absences' | 'student-course'
  | 'advisor-dashboard' | 'advisor-student-detail' | 'advisor-alerts'
  | 'admin-overview' | 'admin-users' | 'admin-students' | 'admin-risk-settings'
  | 'settings';
