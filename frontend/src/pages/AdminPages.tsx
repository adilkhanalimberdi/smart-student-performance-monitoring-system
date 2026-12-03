import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  X,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  UserCheck,
  UserX,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  PageHeader, Table, TR, TD, Divider, Btn, Input, Select, EmptyState, RiskIndicator,
  LoadingBox, ErrorBox, SduSyncSummary, SearchInput, Pagination, Skeleton, TableSkeleton,
} from '../components';
import type {
  AdminOverviewStats,
  AdminUser,
  AdminUserRole,
  AdminStudent,
  AdminStudentQuery,
  AdminRiskConfig,
  AdminPasswordReset,
  CreateUserPayload,
  UpdateRiskConfigPayload,
} from '../types';
import { adminService } from '../service';
import { toRiskLevel, useLoad, useListParams, usePageInRange, fmtNum, fmtDateTime, datasetNames, datasetError, sduUsable } from '../utils';
import { cn } from '../utils/cn';
import { fmtRelative } from '../utils/format';
import { paths } from '../routes';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/** Edits a staff account's full name and email (US3); username and role stay. */
function EditUserModal({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: () => void }) {
  const [fullName, setFullName] = useState(user.fullName);
  const [email, setEmail] = useState(user.email || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      toast.error('Full name and email are required');
      return;
    }
    setIsSaving(true);
    try {
      await adminService.updateUser(user.id, { fullName: fullName.trim(), email: email.trim() });
      toast.success(`Saved ${fullName.trim()}`);
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the account');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
      <div className="bg-surface border border-border rounded-[4px] shadow-md w-full max-w-md my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 id="edit-user-title" className="m-0 text-sm font-semibold text-fg">Edit account</h2>
            <p className="m-0 text-xs text-fg-muted mt-0.5">{user.username} · {user.role.charAt(0) + user.role.slice(1).toLowerCase()}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-fg-muted hover:text-fg p-1 rounded-[3px] bg-transparent border-0 cursor-pointer hover:bg-surface-muted">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <Input label="Full Name" value={fullName} onChange={setFullName} required />
          <Input label="Email Address" type="email" value={email} onChange={setEmail} required />
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Btn variant="secondary" onClick={onClose} disabled={isSaving}>Cancel</Btn>
            <Btn variant="primary" type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</Btn>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==========================================
// 1. Admin Overview
// ==========================================
/** A counter that opens the Students list filtered to what it counts. */
function Counter({ label, value, to, tone }: { label: string; value: number; to?: string; tone?: 'warn' | 'bad' }) {
  const number = (
    <span className={cn('block text-2xl font-semibold tabular-nums', value > 0 && tone === 'bad' ? 'text-risk-high' : value > 0 && tone === 'warn' ? 'text-risk-medium' : 'text-fg')}>
      {value}
    </span>
  );
  const body = <>{number}<span className="block text-xs text-fg-muted mt-0.5">{label}</span></>;
  if (!to) return <div className="p-4">{body}</div>;
  return (
    <Link to={to} className="block p-4 no-underline hover:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
      {body}
    </Link>
  );
}

/** A short list of students who need the admin, each with Sync now (US20). */
function AttentionTable({ title, emptyText, query, describe, moreTo }: {
  title: string;
  emptyText: string;
  query: AdminStudentQuery;
  describe: (student: AdminStudent) => string;
  moreTo: string;
}) {
  const students = useLoad(() => adminService.getStudents({ ...query, size: 10 }), [JSON.stringify(query)]);
  const [syncingIds, setSyncingIds] = useState<Set<string>>(new Set());

  const sync = async (student: AdminStudent) => {
    setSyncingIds(ids => new Set(ids).add(student.id));
    try {
      await adminService.syncStudent(student.id);
      toast.success(`Sync started for ${student.fullName}`);
      students.reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start sync');
    } finally {
      setSyncingIds(ids => { const next = new Set(ids); next.delete(student.id); return next; });
    }
  };

  const total = students.data?.page.totalElements ?? 0;
  return (
    <section className="mb-8">
      <div className="flex items-baseline justify-between mb-2.5">
        <h2 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{title}{students.data ? ` · ${total}` : ''}</h2>
        {total > 10 && <Link to={moreTo} className="text-xs text-accent no-underline hover:underline">See all</Link>}
      </div>
      {students.loading && !students.data ? (
        <div className="border border-border rounded-[3px] bg-surface"><TableSkeleton headers={['Student', 'Why', 'Action']} rows={3} /></div>
      ) : students.error ? (
        <ErrorBox message={students.error} onRetry={students.reload} />
      ) : (students.data?.content.length ?? 0) === 0 ? (
        <p className="m-0 text-sm text-fg-muted">{emptyText}</p>
      ) : (
        <Table headers={['Student', 'Why', '']}>
          {students.data!.content.map(student => (
            <TR key={student.id}>
              <TD>
                <Link to={`${paths.adminStudents}?search=${encodeURIComponent(student.sduStudentId || student.fullName)}`} className="font-medium text-fg no-underline hover:underline">
                  {student.fullName}
                </Link>
                <div className="text-xs text-fg-muted">{[student.sduStudentId, student.advisorName].filter(Boolean).join(' · ') || '—'}</div>
              </TD>
              <TD muted><span className="text-xs">{describe(student)}</span></TD>
              <TD>
                <Btn
                  variant="ghost"
                  size="sm"
                  onClick={() => sync(student)}
                  disabled={student.syncing || syncingIds.has(student.id) || student.sduStatus !== 'CONNECTED'}
                  title={student.sduStatus !== 'CONNECTED' ? 'The student must sign in with SDU again' : 'Sync now'}
                >
                  <RefreshCw size={12} className={cn(syncingIds.has(student.id) && 'animate-spin')} />
                  {student.syncing || syncingIds.has(student.id) ? 'Syncing' : 'Sync now'}
                </Btn>
              </TD>
            </TR>
          ))}
        </Table>
      )}
    </section>
  );
}

function failedText(student: AdminStudent): string {
  const what = student.failedDatasets.length > 0 ? ` (${student.failedDatasets.map(name => datasetNames[name]).join(', ')})` : '';
  return `${student.lastSyncError || 'The sync failed'}${what} · ${fmtRelative(student.lastSyncAt)}`;
}

/** Admin Overview (UX_REDESIGN §3.8): counters, then who needs attention, with Sync now. */
export function AdminOverview() {
  const { data: stats, error, loading, reload } = useLoad<AdminOverviewStats>(() => adminService.getOverviewStats());

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Accounts, SDU connections and risk across the university"
        actions={
          <Btn variant="secondary" size="sm" onClick={reload} disabled={loading}>
            <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
            Refresh
          </Btn>
        }
      />

      {loading && !stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border rounded-[3px] overflow-hidden mb-8">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="bg-surface p-4"><Skeleton className="h-7 w-10 mb-1.5" /><Skeleton className="h-3 w-24" /></div>)}
        </div>
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : stats ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border rounded-[3px] overflow-hidden mb-8 [&>*]:bg-surface">
          <Counter label={`Connected to SDU, of ${stats.studentCount} students`} value={stats.sduConnectedCount} to={`${paths.adminStudents}?sduStatus=CONNECTED`} />
          <Counter label="Need to reconnect SDU" value={stats.sduReconnectNeededCount} to={`${paths.adminStudents}?sduStatus=RECONNECT_REQUIRED`} tone="warn" />
          <Counter label="Last sync failed" value={stats.syncFailedCount} tone="bad" />
          <Counter label="SDU access ends within 7 days" value={stats.sduExpiringSoonCount} tone="warn" />
          <Counter label="High risk" value={stats.highRiskStudentsCount} tone="bad" />
          <Counter label="Medium risk" value={stats.mediumRiskStudentsCount} tone="warn" />
          <Counter label="Students without an advisor" value={stats.unassignedStudentsCount} to={`${paths.adminStudents}?hasAdvisor=false`} tone="warn" />
          <Counter label={`Active accounts, of ${stats.totalAccountsCount}`} value={stats.activeAccountsCount} to={paths.adminStaff} />
        </div>
      ) : null}

      <AttentionTable
        title="Access ends within 7 days"
        emptyText="No student's SDU access ends in the next 7 days."
        query={{ isExpiringSoon: true, sort: 'name' }}
        describe={student => `Access ends ${fmtDateTime(student.sduExpiresAt)}; the student should sign in with SDU again`}
        moreTo={paths.adminStudents}
      />
      <AttentionTable
        title="Last sync failed"
        emptyText="Every student's last sync worked."
        query={{ hasFailedSync: true, sort: 'name' }}
        describe={failedText}
        moreTo={paths.adminStudents}
      />
    </div>
  );
}

// ==========================================
// 2. Staff & user accounts
// ==========================================
export function UserManagement() {
  const list = useListParams();
  const search = list.get('search');
  const roleParam = list.get('role');
  const roleFilter: 'all' | AdminUserRole = roleParam === 'ADVISOR' || roleParam === 'ADMIN' || roleParam === 'STUDENT' ? roleParam : 'all';
  const { data, error, loading, reload } = useLoad(
    () => adminService.getUsers({ search: search || undefined, role: roleFilter === 'all' ? undefined : roleFilter, page: list.page }),
    [search, roleFilter, list.page]
  );
  usePageInRange(data?.page, list.setPage);
  const users = data?.content || [];
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [resetResult, setResetResult] = useState<AdminPasswordReset | null>(null);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const handleRefresh = reload;

  const handleToggleStatus = async (user: AdminUser) => {
    try {
      const updated = await adminService.toggleUserStatus(user.id);
      reload();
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

  return (
    <div>
      <PageHeader
        title="Accounts"
        description={`${data?.page.totalElements ?? 0} ${data?.page.totalElements === 1 ? 'account' : 'accounts'} · students are created automatically when they sign in with SDU`}
        actions={
          <Btn variant="primary" size="sm" onClick={() => setIsModalOpen(true)}>
            <Plus size={14} />
            Create Staff Account
          </Btn>
        }
      />

      <CreateUserModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onUserCreated={handleRefresh} />
      {editing && <EditUserModal key={editing.id} user={editing} onClose={() => setEditing(null)} onSaved={reload} />}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'ADVISOR', 'ADMIN', 'STUDENT'] as const).map(f => (
            <button
              key={f}
              onClick={() => list.set('role', f === 'all' ? null : f)}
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

        <SearchInput
          value={search}
          onChange={value => list.set('search', value || null)}
          placeholder="Search name, user, email..."
          label="Search accounts"
        />
      </div>

      {loading && !data ? (
        <LoadingBox label="Loading accounts..." headers={['Name', 'Username', 'Email', 'Role', 'Status', 'Actions']} />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : users.length === 0 ? (
        <EmptyState
          title={search || roleFilter !== 'all' ? 'No matching accounts' : 'No accounts yet'}
          description={search || roleFilter !== 'all' ? 'Try another search or role.' : undefined}
        />
      ) : (
        <>
        <Table headers={['Name', 'Username', 'Email', 'Role', 'Status', 'Actions']}>
          {users.map(user => (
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
                    <Btn variant="ghost" size="sm" onClick={() => setEditing(user)}>
                      <Pencil size={12} className="inline mr-1" />Edit
                    </Btn>
                  )}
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
        <Pagination page={data!.page} onPage={list.setPage} noun="accounts" />
        </>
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

const SDU_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'Any SDU status' },
  { value: 'CONNECTED', label: 'Connected' },
  { value: 'RECONNECT_REQUIRED', label: 'Reconnect needed' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'REVOKED', label: 'Disconnected' },
  { value: 'NONE', label: 'Never connected' },
];

export function StudentManagement() {
  const params = useListParams();
  const search = params.get('search');
  // An advisor id from the URL is used only when it looks like one, so a hand-edited link cannot break the list
  const advisorId = UUID_PATTERN.test(params.get('advisorId')) ? params.get('advisorId') : '';
  const hasAdvisor = params.get('hasAdvisor') === 'false' ? false : undefined;
  const advisorFilter = hasAdvisor === false ? 'none' : advisorId;
  const sduFilter = params.get('sduStatus');
  const sort = params.get('sort') === 'name' ? 'name' : 'risk';
  const students = useLoad(() => adminService.getStudents({
    search: search || undefined,
    advisorId: advisorId || undefined,
    hasAdvisor,
    sduStatus: (sduFilter || undefined) as AdminStudentQuery['sduStatus'],
    sort,
    page: params.page,
  }), [search, advisorId, hasAdvisor, sduFilter, sort, params.page]);
  usePageInRange(students.data?.page, params.setPage);
  // Deactivated advisors too: their students must still show who they belong to. Every advisor fits in one page.
  const advisors = useLoad(() => adminService.getUsers({ role: 'ADVISOR', size: 100 }));
  const [rows, setRows] = useState<AdminStudent[] | null>(null);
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

  const list = rows ?? students.data?.content ?? [];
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

  const allAdvisors = advisors.data?.content || [];
  const advisorLabel = (advisor: AdminUser) => advisor.isActive ? advisor.fullName : `${advisor.fullName} (inactive)`;
  // New assignments go to active advisors; a row keeps showing its current advisor even when deactivated
  const assignOptions = (currentAdvisorId: string | null) => [
    { value: '', label: 'Unassigned' },
    ...allAdvisors.filter(a => a.isActive || a.id === currentAdvisorId).map(a => ({ value: a.id, label: advisorLabel(a) })),
  ];
  const advisorFilterOptions = [
    { value: '', label: 'Any advisor' },
    { value: 'none', label: 'Without advisor' },
    ...allAdvisors.map(a => ({ value: a.id, label: advisorLabel(a) })),
  ];
  const setAdvisorFilter = (value: string) => {
    setRows(null);
    params.setMany({ advisorId: value && value !== 'none' ? value : null, hasAdvisor: value === 'none' ? 'false' : null });
  };
  const isFiltering = Boolean(search || advisorFilter || sduFilter);

  return (
    <div>
      <PageHeader
        title="Students"
        description={`${students.data?.page.totalElements ?? 0} ${students.data?.page.totalElements === 1 ? 'student' : 'students'} ${isFiltering ? 'match' : 'signed in with SDU'}`}
        actions={
          <Btn variant="secondary" size="sm" onClick={() => { setRows(null); students.reload(); }} disabled={students.loading}>
            <RefreshCw size={13} className={cn(students.loading && 'animate-spin')} />
            Reload
          </Btn>
        }
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 mb-4">
        <SearchInput
          value={search}
          onChange={value => { setRows(null); params.set('search', value || null); }}
          placeholder="Search name or student ID..."
          label="Search students"
        />
        <Select value={advisorFilter} onChange={setAdvisorFilter} options={advisorFilterOptions} className="py-1 text-xs sm:w-48" />
        <Select value={sduFilter} onChange={v => { setRows(null); params.set('sduStatus', v || null); }} options={SDU_STATUS_FILTERS} className="py-1 text-xs sm:w-44" />
        <Select
          value={sort}
          onChange={v => { setRows(null); params.set('sort', v === 'name' ? 'name' : null); }}
          options={[{ value: 'risk', label: 'Highest risk first' }, { value: 'name', label: 'By name' }]}
          className="py-1 text-xs sm:w-44"
        />
      </div>

      {selected && <AdminSyncDetail key={`${selected.id}-${detailVersion}`} student={selected} onClose={() => setSelected(null)} onSync={() => handleSync(selected)} submitting={syncingIds.has(selected.id)} />}

      {students.loading && !students.data ? (
        <LoadingBox label="Loading students..." />
      ) : students.error ? (
        <ErrorBox message={students.error} onRetry={students.reload} />
      ) : list.length === 0 ? (
        isFiltering
          ? <EmptyState title="No matching students" description="Try another search or filter." />
          : <EmptyState title="No students yet" description="Students appear here after their first sign-in with SDU." />
      ) : (
        <>
        <Table headers={['Student', 'GPA', 'Risk', 'Advisor', 'Sync status', 'Last success', 'Actions']}>
          {list.map(s => (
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
                  options={assignOptions(s.advisorId)}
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
        {students.data && <Pagination page={students.data.page} onPage={page => { setRows(null); params.setPage(page); }} noun="students" />}
        </>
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
