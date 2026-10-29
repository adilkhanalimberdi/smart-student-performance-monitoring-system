import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  X,
  Copy,
  KeyRound,
  Search,
  Plus,
  RefreshCw,
  UserCheck,
  UserX,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  PageHeader, StatRow, Table, TR, TD, Divider, Btn, Input, Select, EmptyState, RiskIndicator,
  LoadingBox, ErrorBox, SduSyncSummary,
} from '../components';
import type {
  AdminOverviewStats,
  AdminUser,
  AdminUserRole,
  AdminStudent,
  AdminRiskConfig,
  AdminPasswordReset,
  CreateUserPayload,
  UpdateRiskConfigPayload,
} from '../types';
import { adminService } from '../service';
import { toRiskLevel, useLoad, fmtNum, fmtDateTime, datasetNames, datasetError, sduUsable } from '../utils';
import { cn } from '../utils/cn';

// ==========================================
// Create staff account modal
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
  const [role, setRole] = useState<CreateUserPayload['role']>('ADVISOR');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    try {
      setIsSubmitting(true);
      await adminService.createUser({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        role,
        password,
      });
      toast.success(`User "${username}" created successfully`);
      setFullName('');
      setUsername('');
      setEmail('');
      setRole('ADVISOR');
      setPassword('');
      setConfirmPassword('');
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
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <div>
            <h2 className="text-sm font-semibold text-fg">Create Staff Account</h2>
            <p className="text-xs text-fg-muted mt-0.5">Students do not need accounts: they sign in with SDU</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <Divider label="Identity" />
          <Input label="Full Name" value={fullName} onChange={setFullName} placeholder="e.g. John Doe" required />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Username" value={username} onChange={setUsername} placeholder="e.g. j.doe" required />
            <Input label="Email Address" type="email" value={email} onChange={setEmail} placeholder="e.g. j.doe@sdu.edu.kz" required />
          </div>

          <Divider label="Role" />
          <Select
            label="Role"
            value={role}
            onChange={v => setRole(v as CreateUserPayload['role'])}
            required
            options={[
              { value: 'ADVISOR', label: 'Academic Advisor' },
              { value: 'ADMIN', label: 'Administrator' },
            ]}
          />

          <Divider label="Initial Password" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Password" type="password" value={password} onChange={setPassword} placeholder="••••••••" required />
            <Input label="Confirm Password" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="••••••••" required />
          </div>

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
  const { data: stats, error, loading, reload } = useLoad<AdminOverviewStats>(() => adminService.getOverviewStats());

  return (
    <div>
      <PageHeader
        title="Overview"
        description="System status"
        actions={
          <Btn variant="secondary" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
            Refresh
          </Btn>
        }
      />

      {loading && !stats ? (
        <LoadingBox label="Loading system overview..." />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-7">
          <div className="bg-surface border border-border rounded-[3px] p-5">
            <Divider label="Users" />
            <StatRow label="Students" value={stats.studentCount} />
            <StatRow label="Academic Advisors" value={stats.advisorCount} />
            <StatRow label="Administrators" value={stats.adminCount} />
            <StatRow label="Active accounts" value={stats.activeAccountsCount} sub={`of ${stats.totalAccountsCount}`} />
            <StatRow label="Students without advisor" value={stats.unassignedStudentsCount} />
          </div>

          <div className="bg-surface border border-border rounded-[3px] p-5">
            <Divider label="SDU & Risk" />
            <StatRow label="Connected to SDU" value={stats.sduConnectedCount} sub={`of ${stats.studentCount}`} />
            <StatRow label="Need to reconnect SDU" value={stats.sduReconnectNeededCount} />
            <StatRow label="SDU access ends within 3 days" value={stats.sduExpiringSoonCount} />
            <StatRow label="Last sync failed" value={stats.syncFailedCount} />
            <StatRow label="Students at HIGH risk" value={stats.highRiskStudentsCount} />
            <StatRow label="Students at MEDIUM risk" value={stats.mediumRiskStudentsCount} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ==========================================
// 2. Staff & user accounts
// ==========================================
export function UserManagement() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | AdminUserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [resetResult, setResetResult] = useState<AdminPasswordReset | null>(null);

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

  const handleResetPassword = async (user: AdminUser) => {
    if (!window.confirm(`Generate a new password for ${user.fullName}? The current password stops working.`)) {
      return;
    }
    try {
      setResetResult(await adminService.resetPassword(user.id));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not reset the password');
    }
  };

  const roleBadgeClass: Record<AdminUserRole, string> = {
    STUDENT: 'border-accent text-accent bg-accent/10',
    ADVISOR: 'border-risk-low text-risk-low bg-risk-low/10',
    ADMIN: 'border-border text-fg-muted bg-surface-muted',
  };

  const filteredUsers = users.filter(u => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        title="Accounts"
        description={`${users.length} ${users.length === 1 ? 'account' : 'accounts'} · students are created automatically when they sign in with SDU`}
        actions={
          <Btn variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
            <Plus size={14} />
            Create Staff Account
          </Btn>
        }
      />

      <CreateUserModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onUserCreated={handleRefresh} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'ADVISOR', 'ADMIN', 'STUDENT'] as const).map(f => (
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
        <LoadingBox label="Loading accounts..." />
      ) : filteredUsers.length === 0 ? (
        <EmptyState
          title={searchQuery ? 'No matching users found' : 'No accounts yet'}
          description={searchQuery ? 'Try adjusting your search criteria.' : undefined}
        />
      ) : (
        <Table headers={['Name', 'Username', 'Email', 'Role', 'Status', 'Actions']}>
          {filteredUsers.map(user => (
            <TR key={user.id}>
              <TD><span className="font-medium text-fg">{user.fullName}</span></TD>
              <TD mono>{user.username}</TD>
              <TD muted>{user.email || '—'}</TD>
              <TD>
                <span className={cn('text-[11px] font-medium px-1.5 py-0.5 rounded-[2px] border', roleBadgeClass[user.role])}>
                  {user.role.charAt(0) + user.role.slice(1).toLowerCase()}
                </span>
              </TD>
              <TD>
                <span className={cn('text-xs font-medium', user.isActive ? 'text-risk-low' : 'text-fg-subtle')}>
                  {user.isActive ? 'Active' : 'Inactive'}
                </span>
              </TD>
              <TD>
                <div className="flex gap-1">
                  {user.role !== 'STUDENT' && (
                    <Btn variant="ghost" size="sm" onClick={() => handleResetPassword(user)}>
                      <KeyRound size={12} className="inline mr-1" />Reset password
                    </Btn>
                  )}
                  <ToggleActiveButton active={user.isActive} onClick={() => handleToggleStatus(user)} />
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      )}

      {resetResult && <PasswordResetModal result={resetResult} onClose={() => setResetResult(null)} />}
    </div>
  );
}

/** Shows a newly generated password once; it cannot be retrieved later. */
function PasswordResetModal({ result, onClose }: { result: AdminPasswordReset; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.password);
      setCopied(true);
    } catch {
      toast.error('Could not copy; select the password and copy it by hand');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-lg shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <h2 className="text-sm font-semibold text-fg">New password</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <div className="text-xs text-fg-muted">Username</div>
          <div className="font-mono text-sm text-fg">{result.username}</div>
          <div className="text-xs text-fg-muted">Password</div>
          <div className="flex items-center gap-2">
            <code className="flex-1 font-mono text-sm text-fg bg-surface-muted px-2.5 py-1.5 rounded-[3px] border border-border select-all break-all">
              {result.password}
            </code>
            <Btn variant="secondary" size="sm" onClick={copy}>
              <Copy size={12} /> {copied ? 'Copied' : 'Copy'}
            </Btn>
          </div>
          <p className="text-xs text-fg-muted">
            This password is shown only now. Give it to the account owner; the old password no longer works.
          </p>
          <div className="flex justify-end pt-2 border-t border-border">
            <Btn variant="primary" size="sm" onClick={onClose}>Done</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToggleActiveButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <Btn
      variant="ghost"
      size="sm"
      onClick={onClick}
      className={active ? 'text-risk-high hover:bg-risk-high/10' : 'text-risk-low hover:bg-risk-low/10'}
    >
      {active ? (
        <><UserX size={12} className="inline mr-1" />Deactivate</>
      ) : (
        <><UserCheck size={12} className="inline mr-1" />Activate</>
      )}
    </Btn>
  );
}

// ==========================================
// 3. Students: advisors, SDU state, sync
// ==========================================
function AdminSyncBadge({ student }: { student: AdminStudent }) {
  const label = student.sduStatus === 'EXPIRED' || student.sduStatus === 'RECONNECT_REQUIRED' ? 'Expired'
    : student.sduStatus !== 'CONNECTED' ? 'Not connected' : student.syncing ? 'Syncing'
    : student.lastSyncStatus === 'PARTIAL' ? 'Partial' : student.lastSyncStatus === 'FAILED' ? 'Failed'
    : student.lastSyncStatus === 'SUCCESS' ? 'OK' : 'Not synced';
  return <span className={cn('text-xs font-medium', label === 'OK' ? 'text-risk-low' : 'text-fg-muted')}>{label}</span>;
}

function AdminSyncDetail({ student, onClose, onSync, submitting }: {
  student: AdminStudent; onClose: () => void; onSync: () => void; submitting: boolean;
}) {
  const { data, loading, error, reload } = useLoad(() => adminService.getStudentSdu(student.id), [student.id]);
  useEffect(() => {
    const timer = window.setInterval(reload, data?.syncing ? 2000 : 15000);
    return () => window.clearInterval(timer);
  }, [data?.syncing, reload]);
  const reason = !data ? 'Sync status is unavailable' : !sduUsable(data) ? 'The student must sign in with SDU again'
    : data.syncing || submitting ? 'Sync is already running' : null;
  return <section aria-labelledby="sync-detail-title" className="mb-5 p-4 border border-border rounded bg-surface">
    <div className="flex flex-wrap justify-between gap-3 mb-3">
      <h2 id="sync-detail-title" className="text-sm font-semibold">SDU sync — {student.fullName}</h2>
      <Btn variant="secondary" size="sm" onClick={onClose}>Close sync details</Btn>
    </div>
    {loading && !data ? <LoadingBox label="Loading sync details..." /> : error ? <ErrorBox message={error} onRetry={reload} /> : data && <>
      <SduSyncSummary status={data} />
      {data.datasets?.length ? <Table headers={['Dataset', 'Last success', 'Last attempt', 'Error']}>
        {data.datasets.map(d => <TR key={d.name}>
          <TD>{datasetNames[d.name]}</TD><TD>{fmtDateTime(d.lastSuccessAt)}</TD><TD>{fmtDateTime(d.lastAttemptAt)}</TD>
          <TD>{d.failed ? datasetError(d.errorCode) : d.lastSuccessAt ? '—' : 'Not synced yet'}</TD>
        </TR>)}
      </Table> : <p className="text-xs text-fg-muted">No datasets synced yet.</p>}
    </>}
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <Btn size="sm" disabled={Boolean(reason) || Boolean(error)} onClick={onSync}>Sync now</Btn>
      {reason && <p className="text-xs text-fg-muted">{reason}</p>}
    </div>
  </section>;
}

export function StudentManagement() {
  const students = useLoad(() => adminService.getStudents());
  const advisors = useLoad(() => adminService.getUsers('ADVISOR'));
  const [rows, setRows] = useState<AdminStudent[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<AdminStudent | null>(null);
  const [detailVersion, setDetailVersion] = useState(0);
  const reloadStudents = students.reload;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') { setRows(null); reloadStudents(); }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [reloadStudents]);

  const list = rows ?? students.data ?? [];
  const replaceRow = (updated: AdminStudent) => setRows(list.map(s => (s.id === updated.id ? updated : s)));

  async function handleAssign(student: AdminStudent, advisorId: string) {
    try {
      const updated = await adminService.assignAdvisor(student.id, advisorId || null);
      replaceRow(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not assign advisor');
    }
  }

  // A sync runs in the background; the row shows "Syncing" and the list refreshes itself afterwards
  async function handleSync(student: AdminStudent) {
    setSyncingIds(ids => new Set(ids).add(student.id));
    try {
      await adminService.syncStudent(student.id);
      setRows(null);
      students.reload();
      setDetailVersion(v => v + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start sync');
    } finally {
      setSyncingIds(ids => { const next = new Set(ids); next.delete(student.id); return next; });
    }
  }

  async function handleToggle(student: AdminStudent) {
    try {
      const updated = await adminService.toggleUserStatus(student.id);
      replaceRow({ ...student, isActive: updated.isActive });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update student status');
    }
  }

  const filtered = list.filter(s => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.fullName.toLowerCase().includes(q) || (s.sduStudentId || '').includes(q) || (s.program || '').toLowerCase().includes(q);
  });

  const advisorOptions = [
    { value: '', label: 'Unassigned' },
    ...(advisors.data || []).map(a => ({ value: a.id, label: a.fullName })),
  ];

  return (
    <div>
      <PageHeader
        title="Students"
        description={`${list.length} students signed in with SDU`}
        actions={
          <Btn variant="secondary" size="sm" onClick={() => { setRows(null); students.reload(); }} disabled={students.loading}>
            <RefreshCw size={13} className={cn(students.loading && 'animate-spin')} />
            Reload
          </Btn>
        }
      />

      <div className="relative w-full sm:w-64 mb-4">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search name, student ID, program..."
          className="w-full pl-8 pr-3 py-1 text-xs border border-border rounded-[3px] bg-surface text-fg font-inherit outline-none focus:border-accent"
        />
      </div>

      {selected && <AdminSyncDetail key={`${selected.id}-${detailVersion}`} student={selected} onClose={() => setSelected(null)} onSync={() => handleSync(selected)} submitting={syncingIds.has(selected.id)} />}

      {students.loading && !students.data ? (
        <LoadingBox label="Loading students..." />
      ) : students.error ? (
        <ErrorBox message={students.error} onRetry={students.reload} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No students yet" description="Students appear here after their first sign-in with SDU." />
      ) : (
        <Table headers={['Student', 'GPA', 'Risk', 'Advisor', 'Sync status', 'Last success', 'Actions']}>
          {filtered.map(s => (
            <TR key={s.id} riskLevel={s.riskScore != null && (s.lastSuccessAt || Number(s.riskScore) > 0) ? toRiskLevel(s.riskLevel) : undefined} className={cn(!s.isActive && 'opacity-60')}>
              <TD>
                <div className="font-medium text-fg">{s.fullName}</div>
                <div className="text-xs text-fg-muted">{[s.sduStudentId, s.program].filter(Boolean).join(' · ') || '—'}</div>
              </TD>
              <TD mono>{fmtNum(s.cumulativeGpa, 2)}</TD>
              <TD>
                <div className="flex items-center gap-2">
                  {s.riskScore != null && (s.lastSuccessAt || Number(s.riskScore) > 0) ? <><RiskIndicator level={toRiskLevel(s.riskLevel)} /><span className="text-xs text-fg-muted">{fmtNum(s.riskScore)}</span></> : <span title="Risk has not been calculated from complete data">—</span>}
                </div>
              </TD>
              <TD>
                <Select
                  value={s.advisorId || ''}
                  onChange={v => handleAssign(s, v)}
                  options={advisorOptions}
                  className="min-w-[150px] py-1 text-xs"
                />
              </TD>
              <TD><AdminSyncBadge student={s} />
                {s.sduExpiresSoon && (
                  <div className="text-[11px] text-risk-medium mt-1" title="The student should sign in with SDU again before then, or syncs stop">
                    Access ends {fmtDateTime(s.sduExpiresAt)}
                  </div>
                )}
                {Boolean(s.failedDatasets?.length) && <details className="text-xs mt-1"><summary title={s.failedDatasets.map(d => datasetNames[d]).join(', ')}>{s.failedDatasets.length} failed datasets</summary><span>{s.failedDatasets.map(d => datasetNames[d]).join(', ')}</span></details>}
              </TD>
              <TD muted>
                <div className="text-xs">{fmtDateTime(s.lastSuccessAt)}</div>
                {s.lastSyncStatus && s.lastSyncStatus !== 'SUCCESS' && (
                  <div className="text-[11px] text-risk-medium">{s.lastSyncStatus.toLowerCase()}</div>
                )}
              </TD>
              <TD>
                <div className="flex gap-1">
                  <Btn variant="ghost" size="sm" onClick={() => setSelected(s)}>Sync details</Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    onClick={() => handleSync(s)}
                    disabled={s.syncing || syncingIds.has(s.id) || s.sduStatus !== 'CONNECTED'}
                    title={s.sduStatus !== 'CONNECTED' ? 'The student must sign in with SDU again' : s.syncing ? 'Sync is already running' : 'Sync now'}
                  >
                    <RefreshCw size={12} className={cn(syncingIds.has(s.id) && 'animate-spin')} />
                    {s.syncing || syncingIds.has(s.id) ? 'Syncing' : 'Sync'}
                  </Btn>
                  <ToggleActiveButton active={s.isActive} onClick={() => handleToggle(s)} />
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
// 4. Risk Settings
// ==========================================
function NumInput({
  label,
  value,
  onChange,
  min,
  max,
  step,
  suffix,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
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
          step={step}
          className="w-[80px] px-2 py-1 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent"
        />
        {suffix && <span className="text-xs text-fg-muted">{suffix}</span>}
      </div>
    </div>
  );
}

const DEFAULT_RISK: UpdateRiskConfigPayload = {
  absenceWeight: 40,
  gradeWeight: 40,
  gpaWeight: 20,
  mediumThreshold: 30,
  highThreshold: 60,
  absenceWarn: 15,
  absenceCrit: 25,
  gradeWarn: 70,
  gradeCrit: 50,
  gpaWarn: 2.5,
  gpaCrit: 2.0,
};

export function RiskSettings() {
  const [config, setConfig] = useState<AdminRiskConfig | null>(null);
  const [form, setForm] = useState<UpdateRiskConfigPayload>(DEFAULT_RISK);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    adminService
      .getRiskConfig()
      .then(data => {
        if (!ignore) {
          setConfig(data);
          setForm({
            absenceWeight: Number(data.absenceWeight),
            gradeWeight: Number(data.gradeWeight),
            gpaWeight: Number(data.gpaWeight),
            mediumThreshold: Number(data.mediumThreshold),
            highThreshold: Number(data.highThreshold),
            absenceWarn: Number(data.absenceWarn),
            absenceCrit: Number(data.absenceCrit),
            gradeWarn: Number(data.gradeWarn),
            gradeCrit: Number(data.gradeCrit),
            gpaWarn: Number(data.gpaWarn),
            gpaCrit: Number(data.gpaCrit),
          });
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          toast.error(err instanceof Error ? err.message : 'Failed to load risk configuration');
          setLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  const set = (key: keyof UpdateRiskConfigPayload) => (value: number) => setForm(f => ({ ...f, [key]: value }));
  const totalWeight = form.absenceWeight + form.gradeWeight + form.gpaWeight;

  const handleSaveConfig = async () => {
    if (totalWeight !== 100) {
      toast.error(`Weights must sum to exactly 100% (currently ${totalWeight}%)`);
      return;
    }
    if (form.mediumThreshold >= form.highThreshold) {
      toast.error('Medium risk threshold must be strictly less than High risk threshold');
      return;
    }
    if (form.absenceWarn >= form.absenceCrit) {
      toast.error('Absence warning must be below the critical cutoff');
      return;
    }
    if (form.gradeWarn <= form.gradeCrit || form.gpaWarn <= form.gpaCrit) {
      toast.error('Grade and GPA warning cutoffs must be above their critical cutoffs');
      return;
    }

    try {
      setIsSaving(true);
      const updated = await adminService.updateRiskConfig(form);
      setConfig(updated);
      const count = updated.recalculatedStudents ?? 0;
      toast.success(
        count > 0
          ? `Risk configuration saved; risk recalculated for ${count} student${count === 1 ? '' : 's'}`
          : 'Risk configuration saved',
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save configuration');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Risk Formula Settings"
        description="How SDU grades, absences and GPA turn into a student's risk level."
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
        <LoadingBox label="Loading risk configuration..." />
      ) : (
        <div className="max-w-[640px]">
          <div className="border border-border rounded-[3px] bg-surface p-5 mb-5 shadow-sm">
            <Divider label="Component Weights" />
            <div className="flex items-center gap-2 mb-3.5">
              <span className="text-xs text-fg-muted">Weights must sum to 100%. Current total:</span>
              <strong
                className={cn(
                  'text-xs font-semibold px-2 py-0.5 rounded',
                  totalWeight === 100 ? 'text-risk-low bg-risk-low/10' : 'text-risk-high bg-risk-high/10'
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
              <NumInput label="Absences weight" value={form.absenceWeight} onChange={set('absenceWeight')} min={0} max={100} suffix="%" />
              <NumInput label="Current grade weight" value={form.gradeWeight} onChange={set('gradeWeight')} min={0} max={100} suffix="%" />
              <NumInput label="GPA weight" value={form.gpaWeight} onChange={set('gpaWeight')} min={0} max={100} suffix="%" />
            </div>
          </div>

          <div className="border border-border rounded-[3px] bg-surface p-5 mb-5 shadow-sm">
            <Divider label="Risk Level Thresholds" />
            <p className="text-xs text-fg-muted mb-3.5">
              A risk score ≥ High threshold means HIGH risk; ≥ Medium threshold means MEDIUM; below is LOW.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumInput label="MEDIUM threshold (score ≥)" value={form.mediumThreshold} onChange={set('mediumThreshold')} min={0} max={100} />
              <NumInput label="HIGH threshold (score ≥)" value={form.highThreshold} onChange={set('highThreshold')} min={0} max={100} />
            </div>
          </div>

          <div className="border border-border rounded-[3px] bg-surface p-5 shadow-sm">
            <Divider label="Per-Component Cutoffs" />
            <p className="text-xs text-fg-muted mb-3.5">
              Each component scores 0 when perfect, 50 at its warning cutoff and 100 at its critical cutoff.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <NumInput label="Absences warning (from %)" value={form.absenceWarn} onChange={set('absenceWarn')} suffix="%" />
              <NumInput label="Absences critical (from %)" value={form.absenceCrit} onChange={set('absenceCrit')} suffix="%" />
              <NumInput label="Grade warning (below)" value={form.gradeWarn} onChange={set('gradeWarn')} suffix="/ 100" />
              <NumInput label="Grade critical (below)" value={form.gradeCrit} onChange={set('gradeCrit')} suffix="/ 100" />
              <NumInput label="GPA warning (below)" value={form.gpaWarn} onChange={set('gpaWarn')} step={0.05} suffix="/ 4" />
              <NumInput label="GPA critical (below)" value={form.gpaCrit} onChange={set('gpaCrit')} step={0.05} suffix="/ 4" />
            </div>

            <div className="mt-4 p-3 bg-surface-muted rounded-[2px] text-xs text-fg-muted leading-relaxed border border-border/60">
              <strong>Formula:</strong> Risk Score = absences_sub × {form.absenceWeight}% + grade_sub × {form.gradeWeight}% +
              gpa_sub × {form.gpaWeight}%. Absences use the worst course of the current term, the grade is the average
              current-term grade, and GPA comes from the transcript. Components without SDU data are left out.
              {config?.updatedAt && (
                <div className="mt-2 text-[11px] text-fg-subtle">
                  Last updated by {config.updatedBy || 'admin'} on {new Date(config.updatedAt).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
