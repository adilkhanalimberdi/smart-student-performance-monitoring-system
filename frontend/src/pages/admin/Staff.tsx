import { useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { Btn, Dialog, EmptyState, ErrorBox, Input, Pagination, SearchInput, Select, Skeleton, TableSkeleton, TopLine } from '../../components';
import type { AdminPasswordReset, AdminUser, AdminUserRole, CreateUserPayload } from '../../types';
import { adminService } from '../../service';
import { useListParams, useLoad, usePageInRange } from '../../utils';
import { cn } from '../../utils/cn';
import { ROLE_FILTERS, ROLE_NAMES, staffHeadline } from './staffText';

const HEADERS = ['Name', 'Username', 'Role', 'Status', ''];
const HEAD = 'py-3 pr-5 last:pr-0 text-left text-xs font-medium uppercase tracking-[0.07em] text-fg-3 border-b border-line whitespace-nowrap';

function DialogActions({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-2.5 pt-5 mt-1 border-t border-line">{children}</div>;
}

/** Creates an advisor or administrator; students get their account by signing in with SDU. */
function CreateUserDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<CreateUserPayload['role']>('ADVISOR');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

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
      await adminService.createUser({ fullName: fullName.trim(), username: username.trim(), email: email.trim(), role, password });
      toast.success(`Account "${username.trim()}" created`);
      onCreated();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog title="New staff account" description="Students do not need accounts: they sign in with SDU." onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input label="Full name" value={fullName} onChange={setFullName} placeholder="e.g. Aliya Nurlanovna" required />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Username" value={username} onChange={setUsername} placeholder="e.g. a.nurlanovna" required />
          <Input label="Email" type="email" value={email} onChange={setEmail} placeholder="e.g. a.nurlanovna@sdu.edu.kz" required />
        </div>
        <Select
          label="Role"
          value={role}
          onChange={v => setRole(v as CreateUserPayload['role'])}
          required
          options={[{ value: 'ADVISOR', label: 'Academic advisor' }, { value: 'ADMIN', label: 'Administrator' }]}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Password" type="password" value={password} onChange={setPassword} autoComplete="new-password" required />
          <Input label="Repeat password" type="password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" required />
        </div>
        <DialogActions>
          <Btn variant="secondary" onClick={onClose} disabled={isSubmitting}>Cancel</Btn>
          <Btn variant="primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Creating...' : 'Create account'}</Btn>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Edits a staff account's full name and email (US3); username and role stay. */
function EditUserDialog({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: () => void }) {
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
    <Dialog title="Edit account" description={<><span className="font-mono text-[13px]">{user.username}</span> · {ROLE_NAMES[user.role]}</>} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Input label="Full name" value={fullName} onChange={setFullName} required />
        <Input label="Email" type="email" value={email} onChange={setEmail} required />
        <DialogActions>
          <Btn variant="secondary" onClick={onClose} disabled={isSaving}>Cancel</Btn>
          <Btn variant="primary" type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</Btn>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Shows a newly generated password once; it cannot be retrieved later. */
function PasswordResetDialog({ result, onClose }: { result: AdminPasswordReset; onClose: () => void }) {
  const [isCopied, setIsCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.password);
      setIsCopied(true);
    } catch {
      toast.error('Could not copy; select the password and copy it by hand');
    }
  }

  return (
    <Dialog title="New password" description="Shown only now. Give it to the account owner; the old password no longer works." onClose={onClose} isDismissible={false}>
      <dl className="m-0">
        <div className="flex items-baseline justify-between gap-4 py-3 border-y border-line">
          <dt className="text-sm text-fg-2">Username</dt>
          <dd className="m-0 font-mono text-sm">{result.username}</dd>
        </div>
        <div className="py-3 border-b border-line">
          <dt className="text-sm text-fg-2 mb-2">Password</dt>
          <dd className="m-0 flex items-center gap-2.5">
            <code className="flex-1 font-mono text-[15px] bg-soft px-3 py-2 rounded-[4px] select-all break-all">{result.password}</code>
            <Btn variant="secondary" size="sm" onClick={copy}><Copy size={14} aria-hidden /> {isCopied ? 'Copied' : 'Copy'}</Btn>
          </dd>
        </div>
      </dl>
      <DialogActions><Btn variant="primary" onClick={onClose}>Done</Btn></DialogActions>
    </Dialog>
  );
}

/** Activates or deactivates an account; shared with the admin's Students list. */
export function ToggleActiveButton({ isActive, onClick }: { isActive: boolean; onClick: () => void }) {
  return (
    <Btn variant={isActive ? 'danger' : 'secondary'} size="sm" onClick={onClick}>
      {isActive ? <><UserX size={14} aria-hidden /> Deactivate</> : <><UserCheck size={14} aria-hidden /> Activate</>}
    </Btn>
  );
}

function Status({ isActive }: { isActive: boolean }) {
  return <span className={cn('text-sm', isActive ? 'text-fg' : 'text-fg-3')}>{isActive ? 'Active' : 'Inactive'}</span>;
}

/** Staff (US2, US3): every account, with create, edit, password reset and activation. */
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
  const [isCreating, setIsCreating] = useState(false);
  const [resetResult, setResetResult] = useState<AdminPasswordReset | null>(null);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const isFiltering = Boolean(search || roleFilter !== 'all');
  const total = data?.page.totalElements ?? 0;

  const handleToggleStatus = async (user: AdminUser) => {
    try {
      const updated = await adminService.toggleUserStatus(user.id);
      reload();
      toast.success(`${user.fullName} is now ${updated.isActive ? 'active' : 'inactive'}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update user status');
    }
  };

  const handleResetPassword = async (user: AdminUser) => {
    if (!window.confirm(`Generate a new password for ${user.fullName}? The current password stops working.`)) return;
    try {
      setResetResult(await adminService.resetPassword(user.id));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not reset the password');
    }
  };

  const actions = (user: AdminUser) => (
    <div className="flex flex-wrap gap-2">
      {user.role !== 'STUDENT' && <Btn variant="secondary" size="sm" onClick={() => setEditing(user)}><Pencil size={14} aria-hidden /> Edit</Btn>}
      {user.role !== 'STUDENT' && <Btn variant="secondary" size="sm" onClick={() => handleResetPassword(user)}><KeyRound size={14} aria-hidden /> Reset password</Btn>}
      <ToggleActiveButton isActive={user.isActive} onClick={() => handleToggleStatus(user)} />
    </div>
  );

  let body;
  if (loading && !data) body = <TableSkeleton headers={HEADERS} rows={6} label="Loading accounts..." />;
  else if (error) body = <ErrorBox message={error} onRetry={reload} />;
  else if (users.length === 0) {
    body = <EmptyState title={isFiltering ? 'No matching accounts' : 'No accounts yet'} description={isFiltering ? 'Try another search or role.' : undefined} />;
  } else {
    body = (
      <>
        <table className="hidden lg:table w-full border-collapse fade-in">
          <thead><tr>{HEADERS.map(head => <th key={head || 'actions'} className={HEAD}>{head || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id} className="border-b border-line">
                <td className="py-4 pr-5">
                  <div className={cn('font-semibold', !user.isActive && 'text-fg-2')}>{user.fullName}</div>
                  <div className="text-[13px] text-fg-2">{user.email || '—'}</div>
                </td>
                <td className="py-4 pr-5 font-mono text-[13px] text-fg-2">{user.username}</td>
                <td className="py-4 pr-5 text-sm">{ROLE_NAMES[user.role]}</td>
                <td className="py-4 pr-5"><Status isActive={user.isActive} /></td>
                <td className="py-4">{actions(user)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="lg:hidden m-0 p-0 list-none border-t border-line fade-in">
          {users.map(user => (
            <li key={user.id} className="py-4 border-b border-line">
              <div className="flex items-baseline justify-between gap-3">
                <span className={cn('font-semibold', !user.isActive && 'text-fg-2')}>{user.fullName}</span>
                <Status isActive={user.isActive} />
              </div>
              <div className="text-[13px] text-fg-2 break-words">
                <span className="font-mono">{user.username}</span> · {ROLE_NAMES[user.role]}{user.email && ` · ${user.email}`}
              </div>
              <div className="mt-3">{actions(user)}</div>
            </li>
          ))}
        </ul>
        {data && <Pagination page={data.page} onPage={list.setPage} noun="accounts" />}
      </>
    );
  }

  return (
    <div>
      <TopLine>Staff</TopLine>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          {!data
            ? (loading ? <Skeleton className="h-11 w-72 max-w-full" /> : <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em]">Staff</h1>)
            : (
              <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em]">
                {staffHeadline(total, roleFilter, Boolean(search))}
              </h1>
            )}
          <p className="m-0 mt-3 text-[17px] text-fg-2">Students get an account when they first sign in with SDU.</p>
        </div>
        <Btn variant="primary" onClick={() => setIsCreating(true)}><Plus size={16} aria-hidden /> New staff account</Btn>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-4 mt-10 mb-2">
        <div className="flex gap-6 overflow-x-auto" role="group" aria-label="Role">
          {ROLE_FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={roleFilter === value}
              onClick={() => list.set('role', value === 'all' ? null : value)}
              className={cn(
                'pb-1.5 border-0 border-b-2 bg-transparent text-[15px] cursor-pointer font-inherit whitespace-nowrap',
                roleFilter === value ? 'border-accent text-fg font-semibold' : 'border-transparent text-fg-2 hover:text-fg'
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <SearchInput value={search} onChange={value => list.set('search', value || null)} placeholder="Search name, username, email..." label="Search accounts" className="sm:w-72" />
      </div>
      {body}

      {isCreating && <CreateUserDialog onClose={() => setIsCreating(false)} onCreated={reload} />}
      {editing && <EditUserDialog key={editing.id} user={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      {resetResult && <PasswordResetDialog result={resetResult} onClose={() => setResetResult(null)} />}
    </div>
  );
}
