import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  X,
  Search,
  Plus,
  RefreshCw,
  UserCheck,
  UserX,
  BookOpen,
  GraduationCap,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader, StatRow, Table, TR, TD, Divider, Btn, Input, Select, EmptyState } from '../components';
import type {
  AdminOverviewStats,
  AdminUser,
  AdminUserRole,
  AdminCourse,
  AdminOffering,
  AdminRiskConfig,
  CreateUserPayload,
  CreateCoursePayload,
  CreateOfferingPayload,
  UpdateRiskConfigPayload,
} from '../types';
import { adminService } from '../service';
import { cn } from '../utils/cn';

// ==========================================
// Centered Create User Modal Window
// ==========================================
export function CreateUserModal({
  isOpen,
  onClose,
  onUserCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminUserRole>('STUDENT');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Student-specific fields
  const [faculty, setFaculty] = useState('');
  const [program, setProgram] = useState('');
  const [studyYear, setStudyYear] = useState<number>(1);
  const [advisorId, setAdvisorId] = useState<string>('');

  const [advisors, setAdvisors] = useState<AdminUser[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load advisors if student role is selected
  useEffect(() => {
    let ignore = false;
    if (isOpen && role === 'STUDENT') {
      adminService
        .getUsers('ADVISOR')
        .then(data => {
          if (!ignore) setAdvisors(data);
        })
        .catch(() => {
          if (!ignore) setAdvisors([]);
        });
    }
    return () => {
      ignore = true;
    };
  }, [isOpen, role]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim() || !username.trim() || !email.trim() || !password.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    const payload: CreateUserPayload = {
      fullName: fullName.trim(),
      username: username.trim(),
      email: email.trim(),
      role,
      password,
      faculty: role === 'STUDENT' && faculty.trim() ? faculty.trim() : undefined,
      program: role === 'STUDENT' && program.trim() ? program.trim() : undefined,
      studyYear: role === 'STUDENT' ? studyYear : undefined,
      advisorId: role === 'STUDENT' && advisorId ? advisorId : undefined,
    };

    try {
      setIsSubmitting(true);
      await adminService.createUser(payload);
      toast.success(`User "${username}" created successfully`);
      // Reset form
      setFullName('');
      setUsername('');
      setEmail('');
      setRole('STUDENT');
      setPassword('');
      setConfirmPassword('');
      setFaculty('');
      setProgram('');
      setStudyYear(1);
      setAdvisorId('');
      onUserCreated();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create user';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-surface border border-border rounded-lg shadow-2xl w-full max-w-lg overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <div>
            <h2 className="text-sm font-semibold text-fg">Create User Account</h2>
            <p className="text-xs text-fg-muted mt-0.5">Internal account provisioning</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <Divider label="Identity" />
          <Input
            label="Full Name"
            value={fullName}
            onChange={setFullName}
            placeholder="e.g. John Doe"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Username"
              value={username}
              onChange={setUsername}
              placeholder="e.g. j.doe"
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="e.g. j.doe@univ.edu"
              required
            />
          </div>

          <Divider label="Role & Access" />
          <Select
            label="Role"
            value={role}
            onChange={v => setRole(v as AdminUserRole)}
            required
            options={[
              { value: 'STUDENT', label: 'Student' },
              { value: 'TEACHER', label: 'Teacher' },
              { value: 'ADVISOR', label: 'Academic Advisor' },
              { value: 'ADMIN', label: 'Administrator' },
            ]}
          />

          {/* Student Profile Specifics */}
          {role === 'STUDENT' && (
            <div className="p-3.5 bg-surface-muted/40 rounded border border-border/80 space-y-3">
              <span className="text-xs font-semibold text-fg block">Student Profile Details</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Faculty"
                  value={faculty}
                  onChange={setFaculty}
                  placeholder="e.g. Computer Science"
                />
                <Input
                  label="Program"
                  value={program}
                  onChange={setProgram}
                  placeholder="e.g. Software Engineering"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Study Year"
                  value={String(studyYear)}
                  onChange={v => setStudyYear(Number(v))}
                  options={[
                    { value: '1', label: 'Year 1 (Freshman)' },
                    { value: '2', label: 'Year 2 (Sophomore)' },
                    { value: '3', label: 'Year 3 (Junior)' },
                    { value: '4', label: 'Year 4 (Senior)' },
                  ]}
                />
                <Select
                  label="Assigned Advisor"
                  value={advisorId}
                  onChange={setAdvisorId}
                  options={[
                    { value: '', label: 'None (Unassigned)' },
                    ...advisors.map(a => ({ value: a.id, label: `${a.fullName} (@${a.username})` })),
                  ]}
                />
              </div>
            </div>
          )}

          <Divider label="Initial Password" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              required
            />
            <Input
              label="Confirm Password"
              type="password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="••••••••"
              required
            />
          </div>
          <p className="text-xs text-fg-muted">
            The user will be prompted to change this password on first login.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Btn variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Btn>
            <Btn variant="primary" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Account'}
            </Btn>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 1. Admin Overview
// ==========================================
export function AdminOverview() {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    adminService
      .getOverviewStats()
      .then(data => {
        if (!ignore) {
          setStats(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Failed to load system overview';
          setError(msg);
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setError(null);
    setRefreshKey(k => k + 1);
  };

  return (
    <div>
      <PageHeader
        title="Overview"
        description={`System status · ${stats?.termName || 'Current Term'}`}
        actions={
          <Btn variant="secondary" size="sm" onClick={handleRefresh} disabled={loading}>
            <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
            Refresh
          </Btn>
        }
      />

      {loading && !stats ? (
        <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">
          Loading system overview...
        </div>
      ) : error ? (
        <div className="p-8 text-center text-sm text-risk-high border border-risk-high/30 rounded bg-surface">
          <p>{error}</p>
          <Btn variant="secondary" size="sm" onClick={handleRefresh} className="mt-3">
            Try Again
          </Btn>
        </div>
      ) : stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-7">
          <div className="bg-surface border border-border rounded-[3px] p-5">
            <Divider label="Users" />
            <StatRow label="Students" value={stats.studentCount} />
            <StatRow label="Teachers" value={stats.teacherCount} />
            <StatRow label="Academic Advisors" value={stats.advisorCount} />
            <StatRow label="Administrators" value={stats.adminCount} />
            <StatRow
              label="Active accounts"
              value={stats.activeAccountsCount}
              sub={`of ${stats.totalAccountsCount}`}
            />
          </div>

          <div className="bg-surface border border-border rounded-[3px] p-5">
            <Divider label="Academic" />
            <StatRow label="Courses in catalog" value={stats.coursesCount} />
            <StatRow label="Active offerings" value={stats.offeringsCount} sub={stats.termName} />
            <StatRow label="Total enrollments" value={stats.enrollmentsCount} />
            <StatRow label="Students at HIGH risk" value={stats.highRiskStudentsCount} />
            <StatRow label="Students at MEDIUM risk" value={stats.mediumRiskStudentsCount} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ==========================================
// 2. User Management
// ==========================================
export function UserManagement({ onCreateUser }: { onCreateUser?: () => void }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | AdminUserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    const roleParam = roleFilter === 'all' ? undefined : roleFilter;
    adminService
      .getUsers(roleParam)
      .then(data => {
        if (!ignore) {
          setUsers(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Failed to load users';
          toast.error(msg);
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [roleFilter, refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey(k => k + 1);
  };

  const handleToggleStatus = async (user: AdminUser) => {
    try {
      const updated = await adminService.toggleUserStatus(user.id);
      setUsers(prev => prev.map(u => (u.id === user.id ? updated : u)));
      toast.success(`User ${user.fullName} is now ${updated.isActive ? 'active' : 'inactive'}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update user status';
      toast.error(msg);
    }
  };

  const roleBadgeClass: Record<AdminUserRole, string> = {
    STUDENT: 'border-accent text-accent bg-accent/10',
    TEACHER: 'border-risk-medium text-risk-medium bg-risk-medium/10',
    ADVISOR: 'border-risk-low text-risk-low bg-risk-low/10',
    ADMIN: 'border-border text-fg-muted bg-surface-muted',
  };

  const filteredUsers = users.filter(u => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const handleOpenCreateModal = () => {
    if (onCreateUser) {
      setIsModalOpen(true);
    } else {
      setIsModalOpen(true);
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        description={`${users.length} accounts`}
        actions={
          <Btn variant="primary" size="sm" onClick={handleOpenCreateModal}>
            <Plus size={14} />
            Create User
          </Btn>
        }
      />

      {/* Centered Create User Modal */}
      <CreateUserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onUserCreated={handleRefresh}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        {/* Role Filters */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'STUDENT', 'TEACHER', 'ADVISOR', 'ADMIN'] as const).map(f => (
            <button
              key={f}
              onClick={() => {
                setLoading(true);
                setRoleFilter(f);
              }}
              className={cn(
                'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors whitespace-nowrap',
                roleFilter === f
                  ? 'bg-surface-muted text-fg border-border font-medium'
                  : 'bg-transparent text-fg-muted border-border font-normal hover:text-fg'
              )}
            >
              {f === 'all' ? 'All Roles' : f.charAt(0) + f.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {/* Real-time search */}
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search name, user, email..."
            className="w-full pl-8 pr-3 py-1 text-xs border border-border rounded-[3px] bg-surface text-fg font-inherit outline-none focus:border-accent"
          />
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">
          Loading accounts...
        </div>
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          title={searchQuery ? 'No matching users found' : "You don't have any users registered"}
          description={
            searchQuery
              ? 'Try adjusting your search criteria.'
              : "Click '+ Create User' to add a new user account."
          }
        />
      ) : (
        <Table headers={['Name', 'Username', 'Email', 'Role', 'Status', 'Actions']}>
          {filteredUsers.map(user => (
            <TR key={user.id}>
              <TD>
                <span className="font-medium text-fg">{user.fullName}</span>
              </TD>
              <TD mono>{user.username}</TD>
              <TD muted>{user.email}</TD>
              <TD>
                <span
                  className={cn(
                    'text-[11px] font-medium px-1.5 py-0.5 rounded-[2px] border',
                    roleBadgeClass[user.role]
                  )}
                >
                  {user.role.charAt(0) + user.role.slice(1).toLowerCase()}
                </span>
              </TD>
              <TD>
                <span className={cn('text-xs font-medium', user.isActive ? 'text-risk-low' : 'text-fg-subtle')}>
                  {user.isActive ? 'Active' : 'Inactive'}
                </span>
              </TD>
              <TD>
                <div className="flex gap-1.5">
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleStatus(user)}
                    className={
                      user.isActive
                        ? 'text-risk-high hover:bg-risk-high/10'
                        : 'text-risk-low hover:bg-risk-low/10'
                    }
                  >
                    {user.isActive ? (
                      <>
                        <UserX size={12} className="inline mr-1" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <UserCheck size={12} className="inline mr-1" />
                        Activate
                      </>
                    )}
                  </Btn>
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      )}
    </div>
  );
}

// ==========================================
// 3. Create User (Standalone Centered Page)
// ==========================================
export function CreateUser({ onBack }: { onBack: () => void }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminUserRole>('STUDENT');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [faculty, setFaculty] = useState('');
  const [program, setProgram] = useState('');
  const [studyYear, setStudyYear] = useState<number>(1);
  const [advisorId, setAdvisorId] = useState<string>('');

  const [advisors, setAdvisors] = useState<AdminUser[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    if (role === 'STUDENT') {
      adminService
        .getUsers('ADVISOR')
        .then(data => {
          if (!ignore) setAdvisors(data);
        })
        .catch(() => {
          if (!ignore) setAdvisors([]);
        });
    }
    return () => {
      ignore = true;
    };
  }, [role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim() || !username.trim() || !email.trim() || !password.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    const payload: CreateUserPayload = {
      fullName: fullName.trim(),
      username: username.trim(),
      email: email.trim(),
      role,
      password,
      faculty: role === 'STUDENT' && faculty.trim() ? faculty.trim() : undefined,
      program: role === 'STUDENT' && program.trim() ? program.trim() : undefined,
      studyYear: role === 'STUDENT' ? studyYear : undefined,
      advisorId: role === 'STUDENT' && advisorId ? advisorId : undefined,
    };

    try {
      setIsSubmitting(true);
      await adminService.createUser(payload);
      toast.success(`User "${username}" created successfully`);
      onBack();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create user';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[75vh] py-6 w-full">
      <div className="w-full max-w-[560px]">
        <div className="mb-4 flex items-center justify-between">
          <Btn variant="secondary" size="sm" onClick={onBack}>
            ← Back to Users
          </Btn>
          <span className="text-xs text-fg-muted">Staff Account Provisioning</span>
        </div>

        <div className="flex flex-col gap-4 p-6 border border-border rounded-lg bg-surface shadow-md">
          <div>
            <h1 className="text-lg font-semibold text-fg">Create User Account</h1>
            <p className="text-xs text-fg-muted mt-0.5">
              Internal provisioning for students, teachers, advisors, and admins
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Divider label="Identity" />
            <Input
              label="Full Name"
              value={fullName}
              onChange={setFullName}
              placeholder="e.g. First Last"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Username"
                value={username}
                onChange={setUsername}
                placeholder="e.g. f.lastname"
                required
              />
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={setEmail}
                placeholder="e.g. user@univ.edu"
                required
              />
            </div>

            <Divider label="Role & Access" />
            <Select
              label="Role"
              value={role}
              onChange={v => setRole(v as AdminUserRole)}
              required
              options={[
                { value: 'STUDENT', label: 'Student' },
                { value: 'TEACHER', label: 'Teacher' },
                { value: 'ADVISOR', label: 'Academic Advisor' },
                { value: 'ADMIN', label: 'Administrator' },
              ]}
            />

            {role === 'STUDENT' && (
              <div className="p-3.5 bg-surface-muted/40 rounded border border-border/80 space-y-3">
                <span className="text-xs font-semibold text-fg block">Student Profile Details</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Faculty"
                    value={faculty}
                    onChange={setFaculty}
                    placeholder="e.g. Computer Science"
                  />
                  <Input
                    label="Program"
                    value={program}
                    onChange={setProgram}
                    placeholder="e.g. Software Engineering"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Study Year"
                    value={String(studyYear)}
                    onChange={v => setStudyYear(Number(v))}
                    options={[
                      { value: '1', label: 'Year 1 (Freshman)' },
                      { value: '2', label: 'Year 2 (Sophomore)' },
                      { value: '3', label: 'Year 3 (Junior)' },
                      { value: '4', label: 'Year 4 (Senior)' },
                    ]}
                  />
                  <Select
                    label="Assigned Advisor"
                    value={advisorId}
                    onChange={setAdvisorId}
                    options={[
                      { value: '', label: 'None (Unassigned)' },
                      ...advisors.map(a => ({ value: a.id, label: `${a.fullName} (@${a.username})` })),
                    ]}
                  />
                </div>
              </div>
            )}

            <Divider label="Initial Password" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={setPassword}
                required
              />
              <Input
                label="Confirm Password"
                type="password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                required
              />
            </div>
            <p className="text-xs text-fg-muted">
              The user will be prompted to change this password on first login.
            </p>

            <div className="flex gap-2 mt-2 pt-2 border-t border-border">
              <Btn variant="primary" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Creating...' : 'Create Account'}
              </Btn>
              <Btn variant="secondary" onClick={onBack} disabled={isSubmitting}>
                Cancel
              </Btn>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 4. Course Catalog
// ==========================================
export function CourseCatalog() {
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Form State
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [credits, setCredits] = useState<number>(3);
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    adminService
      .getCourses()
      .then(data => {
        if (!ignore) {
          setCourses(data);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Failed to load courses';
          toast.error(msg);
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey(k => k + 1);
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.error('Please enter course code and title');
      return;
    }
    if (credits < 1 || credits > 10) {
      toast.error('Credits must be between 1 and 10');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: CreateCoursePayload = {
        code: code.trim(),
        name: name.trim(),
        credits,
        description: description.trim() || undefined,
      };
      await adminService.createCourse(payload);
      toast.success(`Course "${code}" added to catalog`);
      setCode('');
      setName('');
      setCredits(3);
      setDescription('');
      setShowForm(false);
      handleRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create course';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCourse = async (course: AdminCourse) => {
    if (!window.confirm(`Are you sure you want to remove course "${course.code}"?`)) {
      return;
    }

    try {
      await adminService.deleteCourse(course.id);
      toast.success(`Course "${course.code}" removed`);
      setCourses(prev => prev.filter(c => c.id !== course.id));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete course';
      toast.error(msg);
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Catalog"
        description={`${courses.length} courses registered`}
        actions={
          <Btn variant="primary" size="sm" onClick={() => setShowForm(s => !s)}>
            <Plus size={14} />
            {showForm ? 'Cancel' : '+ Add Course'}
          </Btn>
        }
      />

      {showForm && (
        <form
          onSubmit={handleCreateCourse}
          className="border border-border rounded-[3px] p-5 mb-5 bg-surface shadow-sm animate-in fade-in"
        >
          <div className="text-[13px] font-medium mb-3.5 text-fg flex items-center gap-2">
            <BookOpen size={16} className="text-accent" />
            New Course Specification
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
            <Input
              label="Course Code"
              placeholder="e.g. CS 310"
              value={code}
              onChange={setCode}
              required
            />
            <Input
              label="Course Name"
              placeholder="e.g. Data Structures & Algorithms"
              value={name}
              onChange={setName}
              required
            />
            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">
                Credits <span className="text-risk-high">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={credits}
                onChange={e => setCredits(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] outline-none font-inherit focus:border-accent"
                required
              />
            </div>
            <Input
              label="Department / Description"
              placeholder="e.g. Computer Science"
              value={description}
              onChange={setDescription}
            />
          </div>
          <div className="flex gap-2">
            <Btn variant="primary" size="sm" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Course'}
            </Btn>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Btn>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">
          Loading catalog...
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          title="You don't have any courses in the catalog"
          description="Click '+ Add Course' to create your first course."
        />
      ) : (
        <Table headers={['Code', 'Name', 'Description', 'Credits', 'Actions']}>
          {courses.map(c => (
            <TR key={c.id}>
              <TD mono>{c.code}</TD>
              <TD>
                <span className="font-medium text-fg">{c.name}</span>
              </TD>
              <TD muted>{c.description || '—'}</TD>
              <TD muted right>
                {c.credits}
              </TD>
              <TD>
                <div className="flex gap-1.5">
                  <Btn
                    variant="ghost"
                    size="sm"
                    className="text-risk-high hover:bg-risk-high/10"
                    onClick={() => handleDeleteCourse(c)}
                  >
                    <Trash2 size={13} className="inline mr-1" />
                    Remove
                  </Btn>
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      )}
    </div>
  );
}

// ==========================================
// Centered Enroll Student Modal Window
// ==========================================
function EnrollStudentModal({
  offering,
  isOpen,
  onClose,
  onEnrolled,
}: {
  offering: AdminOffering | null;
  isOpen: boolean;
  onClose: () => void;
  onEnrolled: () => void;
}) {
  const [students, setStudents] = useState<AdminUser[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;
    if (isOpen) {
      adminService
        .getUsers('STUDENT')
        .then(data => {
          if (!ignore) {
            const activeStudents = data.filter(s => s.isActive);
            setStudents(activeStudents);
            if (activeStudents.length > 0) setSelectedStudentId(activeStudents[0].id);
            setLoadingStudents(false);
          }
        })
        .catch(() => {
          if (!ignore) {
            setStudents([]);
            setLoadingStudents(false);
          }
        });
    }
    return () => {
      ignore = true;
    };
  }, [isOpen]);

  if (!isOpen || !offering) return null;

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      toast.error('Please select a student');
      return;
    }

    try {
      setIsSubmitting(true);
      await adminService.enrollStudent(offering.id, selectedStudentId);
      toast.success('Student enrolled successfully');
      onEnrolled();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to enroll student';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-surface border border-border rounded-lg shadow-2xl w-full max-w-md overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <div>
            <h2 className="text-sm font-semibold text-fg">Enroll Student</h2>
            <p className="text-xs text-fg-muted mt-0.5">
              {offering.courseCode} · Section {offering.section} ({offering.termName})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleEnroll} className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-fg-muted block mb-1">
              Select Student <span className="text-risk-high">*</span>
            </label>
            {loadingStudents ? (
              <div className="text-xs text-fg-muted py-2">Loading students...</div>
            ) : students.length === 0 ? (
              <div className="text-xs text-risk-medium py-2">
                No active students available for enrollment.
              </div>
            ) : (
              <select
                value={selectedStudentId}
                onChange={e => setSelectedStudentId(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
                required
              >
                {students.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} (@{s.username})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Btn variant="secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Btn>
            <Btn
              variant="primary"
              type="submit"
              disabled={isSubmitting || students.length === 0}
            >
              {isSubmitting ? 'Enrolling...' : 'Enroll in Offering'}
            </Btn>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 5. Course Offerings
// ==========================================
export function CourseOfferings() {
  const [offerings, setOfferings] = useState<AdminOffering[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [teachers, setTeachers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // New offering form state
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [termName, setTermName] = useState('Fall 2025');
  const [section, setSection] = useState('A');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Enroll modal state
  const [offeringForEnroll, setOfferingForEnroll] = useState<AdminOffering | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      adminService.getOfferings(),
      adminService.getCourses(),
      adminService.getUsers('TEACHER'),
    ])
      .then(([offeringsData, coursesData, teachersData]) => {
        if (!ignore) {
          setOfferings(offeringsData);
          setCourses(coursesData);
          const activeTeachers = teachersData.filter(t => t.isActive);
          setTeachers(activeTeachers);

          if (coursesData.length > 0 && !selectedCourseId) {
            setSelectedCourseId(coursesData[0].id);
          }
          if (activeTeachers.length > 0 && !selectedTeacherId) {
            setSelectedTeacherId(activeTeachers[0].id);
          }
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Failed to load offerings data';
          toast.error(msg);
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [refreshKey, selectedCourseId, selectedTeacherId]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshKey(k => k + 1);
  };

  const handleCreateOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !selectedTeacherId || !termName.trim() || !section.trim()) {
      toast.error('Please fill in all offering details');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: CreateOfferingPayload = {
        courseId: selectedCourseId,
        teacherId: selectedTeacherId,
        termName: termName.trim(),
        section: section.trim(),
      };
      await adminService.createOffering(payload);
      toast.success('Offering scheduled successfully');
      setShowForm(false);
      handleRefresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create offering';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Course Offerings"
        description="Scheduled offerings by term"
        actions={
          <Btn variant="primary" size="sm" onClick={() => setShowForm(s => !s)}>
            <Plus size={14} />
            {showForm ? 'Cancel' : '+ New Offering'}
          </Btn>
        }
      />

      {/* Enroll Student Modal */}
      <EnrollStudentModal
        offering={offeringForEnroll}
        isOpen={Boolean(offeringForEnroll)}
        onClose={() => setOfferingForEnroll(null)}
        onEnrolled={handleRefresh}
      />

      {showForm && (
        <form
          onSubmit={handleCreateOffering}
          className="border border-border rounded-[3px] p-5 mb-5 bg-surface shadow-sm animate-in fade-in"
        >
          <div className="text-[13px] font-medium mb-3.5 text-fg flex items-center gap-2">
            <GraduationCap size={16} className="text-accent" />
            Schedule New Course Offering
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">Course</label>
              <select
                value={selectedCourseId}
                onChange={e => setSelectedCourseId(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
                required
              >
                {courses.length === 0 && <option value="">No courses in catalog</option>}
                {courses.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">Instructor</label>
              <select
                value={selectedTeacherId}
                onChange={e => setSelectedTeacherId(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
                required
              >
                {teachers.length === 0 && <option value="">No active teachers found</option>}
                {teachers.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} (@{t.username})
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Term"
              placeholder="e.g. Fall 2025"
              value={termName}
              onChange={setTermName}
              required
            />

            <Input
              label="Section"
              placeholder="e.g. A"
              value={section}
              onChange={setSection}
              required
            />
          </div>

          <div className="flex gap-2">
            <Btn
              variant="primary"
              size="sm"
              type="submit"
              disabled={isSubmitting || courses.length === 0 || teachers.length === 0}
            >
              {isSubmitting ? 'Creating...' : 'Create Offering'}
            </Btn>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>
              Cancel
            </Btn>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">
          Loading offerings...
        </div>
      ) : offerings.length === 0 ? (
        <EmptyState
          title="You don't have any course offerings"
          description="Click '+ New Offering' to schedule a course for a term."
        />
      ) : (
        <Table headers={['Course', 'Instructor', 'Term', 'Section', 'Enrolled', 'Actions']}>
          {offerings.map(off => (
            <TR key={off.id}>
              <TD>
                <div className="font-medium text-fg">{off.courseCode}</div>
                <div className="text-xs text-fg-muted">{off.courseName}</div>
              </TD>
              <TD muted>
                <span className="text-fg">{off.teacherName}</span>
                <span className="text-xs text-fg-muted ml-1">(@{off.teacherUsername})</span>
              </TD>
              <TD muted>{off.termName}</TD>
              <TD muted>Section {off.section}</TD>
              <TD muted right>
                <span className="font-semibold text-fg">{off.enrollmentCount}</span>
              </TD>
              <TD>
                <div className="flex gap-1.5">
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => setOfferingForEnroll(off)}
                    className="text-accent hover:bg-accent/10"
                  >
                    + Enroll Student
                  </Btn>
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      )}
    </div>
  );
}

// Helper Number Input
function NumInput({
  label,
  value,
  onChange,
  min,
  max,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-fg-muted block mb-1">{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          value={value}
          onChange={e => onChange(Number(e.target.value))}
          min={min}
          max={max}
          className="w-[80px] px-2 py-1 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent"
        />
        {suffix && <span className="text-xs text-fg-muted">{suffix}</span>}
      </div>
    </div>
  );
}

// ==========================================
// 6. Risk Settings
// ==========================================
export function RiskSettings() {
  const [config, setConfig] = useState<AdminRiskConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Form values
  const [attendanceWeight, setAttendanceWeight] = useState(40);
  const [scoreWeight, setScoreWeight] = useState(45);
  const [missedWeight, setMissedWeight] = useState(15);
  const [mediumThreshold, setMediumThreshold] = useState(30);
  const [highThreshold, setHighThreshold] = useState(60);
  const [attendanceWarn, setAttendanceWarn] = useState(75);
  const [attendanceCrit, setAttendanceCrit] = useState(65);
  const [scoreWarn, setScoreWarn] = useState(65);
  const [scoreCrit, setScoreCrit] = useState(55);

  useEffect(() => {
    let ignore = false;
    adminService
      .getRiskConfig()
      .then(data => {
        if (!ignore) {
          setConfig(data);
          setAttendanceWeight(data.attendanceWeight);
          setScoreWeight(data.scoreWeight);
          setMissedWeight(data.missedWeight);
          setMediumThreshold(data.mediumThreshold);
          setHighThreshold(data.highThreshold);
          setAttendanceWarn(data.attendanceWarn);
          setAttendanceCrit(data.attendanceCrit);
          setScoreWarn(data.scoreWarn);
          setScoreCrit(data.scoreCrit);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Failed to load risk configuration';
          toast.error(msg);
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  const totalWeight = attendanceWeight + scoreWeight + missedWeight;

  const handleSaveConfig = async () => {
    if (totalWeight !== 100) {
      toast.error(`Weights must sum to exactly 100% (currently ${totalWeight}%)`);
      return;
    }

    if (mediumThreshold >= highThreshold) {
      toast.error('Medium risk threshold must be strictly less than High risk threshold');
      return;
    }

    try {
      setIsSaving(true);
      const payload: UpdateRiskConfigPayload = {
        attendanceWeight,
        scoreWeight,
        missedWeight,
        mediumThreshold,
        highThreshold,
        attendanceWarn,
        attendanceCrit,
        scoreWarn,
        scoreCrit,
      };
      const updated = await adminService.updateRiskConfig(payload);
      setConfig(updated);
      toast.success('Risk calculation configuration saved successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration';
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Risk Formula Settings"
        description="Configure the scoring formula and thresholds used to calculate student risk levels."
        actions={
          <div className="flex gap-2">
            <Btn
              variant="secondary"
              size="sm"
              onClick={() => {
                setLoading(true);
                setRefreshKey(k => k + 1);
              }}
              disabled={isSaving || loading}
            >
              <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
              Reload
            </Btn>
            <Btn variant="primary" size="sm" onClick={handleSaveConfig} disabled={isSaving || loading}>
              {isSaving ? 'Saving...' : 'Save Configuration'}
            </Btn>
          </div>
        }
      />

      {loading ? (
        <div className="p-8 text-center text-sm text-fg-muted border border-border rounded bg-surface">
          Loading risk configuration...
        </div>
      ) : (
        <div className="max-w-[640px]">
          {/* Weights */}
          <div className="border border-border rounded-[3px] bg-surface p-5 mb-5 shadow-sm">
            <Divider label="Component Weights" />
            <div className="flex items-center gap-2 mb-3.5">
              <span className="text-xs text-fg-muted">Weights must sum to 100%. Current total:</span>
              <strong
                className={cn(
                  'text-xs font-semibold px-2 py-0.5 rounded',
                  totalWeight === 100
                    ? 'text-risk-low bg-risk-low/10'
                    : 'text-risk-high bg-risk-high/10'
                )}
              >
                {totalWeight}%
              </strong>
              {totalWeight === 100 ? (
                <CheckCircle2 size={14} className="text-risk-low" />
              ) : (
                <AlertTriangle size={14} className="text-risk-high" />
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <NumInput
                label="Attendance Rate weight"
                value={attendanceWeight}
                onChange={setAttendanceWeight}
                min={0}
                max={100}
                suffix="%"
              />
              <NumInput
                label="Current Score weight"
                value={scoreWeight}
                onChange={setScoreWeight}
                min={0}
                max={100}
                suffix="%"
              />
              <NumInput
                label="Missed Assignments weight"
                value={missedWeight}
                onChange={setMissedWeight}
                min={0}
                max={100}
                suffix="%"
              />
            </div>
          </div>

          {/* Level Thresholds */}
          <div className="border border-border rounded-[3px] bg-surface p-5 mb-5 shadow-sm">
            <Divider label="Risk Level Thresholds" />
            <p className="text-xs text-fg-muted mb-3.5">
              A composite risk score ≥ High threshold triggers HIGH risk; ≥ Medium threshold triggers MEDIUM; below is LOW.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumInput
                label="MEDIUM threshold (score ≥)"
                value={mediumThreshold}
                onChange={setMediumThreshold}
                min={0}
                max={100}
              />
              <NumInput
                label="HIGH threshold (score ≥)"
                value={highThreshold}
                onChange={setHighThreshold}
                min={0}
                max={100}
              />
            </div>
          </div>

          {/* Per-component Cutoffs */}
          <div className="border border-border rounded-[3px] bg-surface p-5 shadow-sm">
            <Divider label="Per-Component Cutoffs" />
            <p className="text-xs text-fg-muted mb-3.5">
              Individual thresholds used to compute component sub-scores.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumInput
                label="Attendance warning (below %)"
                value={attendanceWarn}
                onChange={setAttendanceWarn}
                suffix="%"
              />
              <NumInput
                label="Attendance critical (below %)"
                value={attendanceCrit}
                onChange={setAttendanceCrit}
                suffix="%"
              />
              <NumInput
                label="Score warning (below %)"
                value={scoreWarn}
                onChange={setScoreWarn}
                suffix="%"
              />
              <NumInput
                label="Score critical (below %)"
                value={scoreCrit}
                onChange={setScoreCrit}
                suffix="%"
              />
            </div>

            <div className="mt-4 p-3 bg-surface-muted rounded-[2px] text-xs text-fg-muted leading-relaxed border border-border/60">
              <strong>Formula preview:</strong> Risk Score = (attendance_sub × {attendanceWeight}%) +
              (score_sub × {scoreWeight}%) + (missed_sub × {missedWeight}%). Each sub-score is 0–100 based
              on how far the value falls below its critical cutoff.
              {config?.updatedAt && (
                <div className="mt-2 text-[11px] text-fg-subtle">
                  Last updated by {config.updatedBy || 'admin'} on{' '}
                  {new Date(config.updatedAt).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
