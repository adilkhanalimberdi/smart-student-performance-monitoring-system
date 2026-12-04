import { useState } from 'react';
import toast from 'react-hot-toast';
import { Sun, Moon, Unplug, KeyRound, Trash2 } from 'lucide-react';
import { PageHeader, Divider, Btn, Input, LoadingBox, ErrorBox, RefreshButton, SduConnectionBanner, SduSyncSummary, AiPrivacyNote } from '../components';
import type { Role } from '../types';
import { studentService, userService } from '../service';
import { assistantService } from '../service/assistantService';
import { TokenRepository } from '../repository';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/useTheme';
import { useLoad, fmtDate, fmtDateTime, sduUsable } from '../utils';
import { cn } from '../utils/cn';

const roleLabels: Record<Role, string> = {
  student: 'Student',
  advisor: 'Academic Advisor',
  admin: 'Administrator',
};

const statusLabels: Record<string, string> = {
  CONNECTED: 'Connected',
  EXPIRED: 'Access expired',
  RECONNECT_REQUIRED: 'Sign-in required',
  REVOKED: 'Disconnected',
};

const syncLabels: Record<string, string> = {
  SUCCESS: 'Complete',
  PARTIAL: 'Partly complete',
  FAILED: 'Failed',
};

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-4 py-2 border-b border-border last:border-b-0">
      <span className="sm:w-44 shrink-0 text-xs text-fg-muted">{label}</span>
      <span className="text-[13px] text-fg break-words">{value || '—'}</span>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('border border-border rounded-[3px] bg-surface px-4 py-2', className)}>
      {children}
    </div>
  );
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  const options = [
    { value: 'light' as const, label: 'Light', icon: <Sun size={14} /> },
    { value: 'dark' as const, label: 'Dark', icon: <Moon size={14} /> },
  ];

  return (
    <>
      <Divider label="Appearance" />
      <div className="flex gap-2">
        {options.map(o => (
          <button
            key={o.value}
            onClick={() => setTheme(o.value)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 border rounded-[3px] text-[13px] cursor-pointer font-inherit transition-colors',
              theme === o.value
                ? 'border-accent text-accent bg-accent/5 font-medium'
                : 'border-border text-fg-muted bg-transparent hover:text-fg hover:bg-surface-muted'
            )}
          >
            {o.icon} {o.label}
          </button>
        ))}
      </div>
    </>
  );
}

function StudentSettings() {
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard());
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  async function handleSync() {
    setSyncing(true);
    try {
      await studentService.sync();
    } catch {
      toast.error('SDU did not answer. Your saved data is still shown.');
    } finally {
      setSyncing(false);
      reload();
    }
  }

  async function handleDisconnect() {
    if (!window.confirm('Disconnect SDU? Your data stays in SSPMS but will no longer be updated.')) {
      return;
    }
    setDisconnecting(true);
    try {
      await studentService.disconnect();
      toast.success('SDU disconnected');
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not disconnect SDU');
    } finally {
      setDisconnecting(false);
    }
  }

  if (loading && !data) return <LoadingBox label="Loading your settings..." />;
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const { student, sdu } = data;

  return (
    <>
      <Divider label="Profile" />
      <Card>
        <Field label="Full name" value={student.fullName} />
        <Field label="Student ID" value={student.sduStudentId} />
        <Field label="Email" value={student.email} />
        <Field label="Program" value={student.program} />
        <Field label="Advisor" value={student.advisorName || student.sduAdvisorName} />
      </Card>
      <p className="mt-2 text-[11px] text-fg-subtle">Your profile comes from the SDU portal and is updated with every sync.</p>

      <Divider label="SDU Connection" />
      <SduConnectionBanner status={sdu} />
      <SduSyncSummary status={sdu} />
      <Card>
        <Field label="Status" value={sdu.status ? statusLabels[sdu.status] : 'Not connected'} />
        <Field label="Access valid until" value={sdu.connected ? fmtDate(sdu.expiresAt) : null} />
        <Field label="Last synced" value={sdu.lastSuccessAt ? fmtDateTime(sdu.lastSuccessAt) : null} />
        <Field label="Last attempt finished" value={sdu.lastSyncAt ? fmtDateTime(sdu.lastSyncAt) : null} />
        <Field label="Last sync result" value={sdu.lastSyncStatus ? syncLabels[sdu.lastSyncStatus] : null} />
      </Card>
      <div className="flex flex-wrap gap-2 mt-3">
        {sduUsable(sdu) ? (
          <>
            <RefreshButton onClick={handleSync} busy={syncing || sdu.syncing} />
            <Btn variant="danger" size="sm" onClick={handleDisconnect} disabled={disconnecting}>
              <Unplug size={13} />
              {disconnecting ? 'Disconnecting...' : 'Disconnect SDU'}
            </Btn>
          </>
        ) : null}
      </div>
      <p className="mt-2 text-[11px] text-fg-subtle">
        SSPMS only reads your data and never sees your SDU password. SDU access lasts 30 days; after that,
        sign in with SDU again. Disconnecting stops updates and keeps the data already saved.
      </p>
    </>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const tokens = await userService.changePassword({ currentPassword: current, newPassword: next });
      TokenRepository.setTokens(tokens.accessToken, tokens.refreshToken);
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.success('Password changed');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the password');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Divider label="Password" />
      <form onSubmit={handleSubmit} className="max-w-sm flex flex-col gap-3">
        <Input label="Current password" type="password" value={current} onChange={setCurrent} required />
        <Input label="New password" type="password" value={next} onChange={setNext} required />
        <Input label="Repeat new password" type="password" value={confirm} onChange={setConfirm} required />
        <p className="text-[11px] text-fg-subtle">
          At least 10 characters with letters and digits, not containing your username.
          Other devices are signed out after the change.
        </p>
        {error && <p className="text-xs text-risk-high">{error}</p>}
        <div>
          <Btn type="submit" disabled={saving || !current || !next || !confirm}>
            <KeyRound size={13} />
            {saving ? 'Saving...' : 'Change password'}
          </Btn>
        </div>
      </form>
    </>
  );
}

/** Students and advisors can clear their assistant conversations (UX_REDESIGN §3.9). */
function AssistantData() {
  const [isClearing, setIsClearing] = useState(false);

  const clear = async () => {
    if (!window.confirm('Delete all your assistant conversations? This cannot be undone.')) return;
    setIsClearing(true);
    try {
      const deleted = await assistantService.deleteAllConversations();
      toast.success(deleted === 0 ? 'You had no conversations' : `Deleted ${deleted} ${deleted === 1 ? 'conversation' : 'conversations'}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the conversations');
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <>
      <Divider label="AI assistant" />
      <p className="m-0 mb-3 text-[13px] text-fg-muted max-w-[560px]">
        Your conversations with the assistant are kept so you can come back to them. You can delete them all here;
        today's question limit stays as it is.
      </p>
      <Btn variant="danger" size="sm" onClick={clear} disabled={isClearing}>
        <Trash2 size={13} aria-hidden /> {isClearing ? 'Deleting...' : 'Clear my conversations'}
      </Btn>
    </>
  );
}

function StaffProfile({ role }: { role: Role }) {
  const { user } = useAuth();
  const { data } = useLoad(() => userService.getCurrentUser());

  return (
    <>
      <Divider label="Profile" />
      <Card>
        <Field label="Full name" value={data?.fullName ?? user?.fullName} />
        <Field label="Username" value={data?.username ?? user?.username} />
        <Field label="Email" value={data?.email} />
        <Field label="Role" value={roleLabels[role]} />
      </Card>
      <p className="mt-2 text-[11px] text-fg-subtle">Name and email are managed by an administrator in Staff.</p>
    </>
  );
}

export function SettingsPage({ role }: { role: Role }) {
  return (
    <div className="max-w-[720px] mx-auto">
      <PageHeader title="Settings" description="Your account and preferences" />

      {role === 'student' ? (
        <>
          <StudentSettings />
          <AiPrivacyNote heading="AI and your data" />
          <AssistantData />
        </>
      ) : (
        <>
          <StaffProfile role={role} />
          <ChangePassword />
          {role === 'advisor' && <AssistantData />}
        </>
      )}

      <Appearance />
    </div>
  );
}

export default SettingsPage;
