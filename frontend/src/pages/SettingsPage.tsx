import { useState } from 'react';
import toast from 'react-hot-toast';
import { Sun, Moon, Unplug, KeyRound, Trash2 } from 'lucide-react';
import { Divider, Btn, Input, ErrorBox, RefreshButton, SduConnectionBanner, SduSyncSummary, AiPrivacyNote, Skeleton, TopLine } from '../components';
import type { Role } from '../types';
import { studentService, userService } from '../service';
import { assistantService } from '../service/assistantService';
import { TokenRepository } from '../repository';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/useTheme';
import { useLoad, fmtDate, fmtDateTime, sduUsable, needsSduSignIn } from '../utils';
import { cn } from '../utils/cn';
import { DeleteMyData } from './DeleteMyData';
import { TelegramNotifications } from './TelegramNotifications';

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
    <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-6 py-3 border-b border-line">
      <dt className="sm:w-48 shrink-0 text-sm text-fg-2">{label}</dt>
      <dd className="m-0 text-fg break-words">{value || '—'}</dd>
    </div>
  );
}

function Fields({ children }: { children: React.ReactNode }) {
  return <dl className="m-0">{children}</dl>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="m-0 mt-3 text-[13px] text-fg-3 leading-relaxed">{children}</p>;
}

function FieldsSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-6 py-3.5 border-b border-line"><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-48" /></div>
      ))}
    </div>
  );
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  const options = [
    { value: 'light' as const, label: 'Light', icon: <Sun size={16} aria-hidden /> },
    { value: 'dark' as const, label: 'Dark', icon: <Moon size={16} aria-hidden /> },
  ];

  return (
    <>
      <Divider label="Appearance" />
      <div className="flex gap-2.5 mt-4" role="group" aria-label="Theme">
        {options.map(o => (
          <button
            key={o.value}
            type="button"
            aria-pressed={theme === o.value}
            onClick={() => setTheme(o.value)}
            className={cn(
              'flex items-center gap-2 h-10 px-4 border-[1.5px] rounded-[4px] text-sm cursor-pointer font-inherit transition-colors',
              theme === o.value
                ? 'border-fg text-fg bg-soft font-semibold'
                : 'border-line text-fg-2 bg-transparent hover:text-fg hover:border-fg'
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
  const { data, error, loading, reload } = useLoad(() => studentService.getDashboard(), [], { cacheAs: 'student-dashboard' });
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

  if (loading && !data) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading your settings...</span>
        <Divider label="Profile" />
        <FieldsSkeleton rows={5} />
        <Divider label="SDU connection" />
        <FieldsSkeleton rows={3} />
      </div>
    );
  }
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return null;

  const { student, sdu } = data;

  return (
    <>
      <Divider label="Profile" />
      <Fields>
        <Field label="Full name" value={student.fullName} />
        <Field label="Student ID" value={student.sduStudentId} />
        <Field label="Email" value={student.email} />
        <Field label="Program" value={student.program} />
        <Field label="Advisor" value={student.advisorName || student.sduAdvisorName} />
      </Fields>
      <Note>Your profile comes from the SDU portal and is updated with every sync.</Note>

      <Divider label="SDU connection" />
      <div className="mt-4"><SduConnectionBanner status={sdu} /></div>
      {!needsSduSignIn(sdu) && <SduSyncSummary status={sdu} />}
      <Fields>
        <Field label="Status" value={sdu.status ? statusLabels[sdu.status] : 'Not connected'} />
        <Field label="Access valid until" value={sdu.connected ? fmtDate(sdu.expiresAt) : null} />
        <Field label="Last synced" value={sdu.lastSuccessAt ? fmtDateTime(sdu.lastSuccessAt) : null} />
        <Field label="Last attempt finished" value={sdu.lastSyncAt ? fmtDateTime(sdu.lastSyncAt) : null} />
        <Field label="Last sync result" value={sdu.lastSyncStatus ? syncLabels[sdu.lastSyncStatus] : null} />
      </Fields>
      <div className="flex flex-wrap gap-2.5 mt-5">
        {sduUsable(sdu) ? (
          <>
            <RefreshButton onClick={handleSync} busy={syncing || sdu.syncing} />
            <Btn variant="danger" size="sm" onClick={handleDisconnect} disabled={disconnecting}>
              <Unplug size={14} aria-hidden />
              {disconnecting ? 'Disconnecting...' : 'Disconnect SDU'}
            </Btn>
          </>
        ) : null}
      </div>
      <Note>
        SSPMS only reads your data and never sees your SDU password. SDU access lasts 30 days; after that,
        sign in with SDU again. Disconnecting stops updates and keeps the data already saved.
      </Note>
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
      <form onSubmit={handleSubmit} className="max-w-sm flex flex-col gap-4 mt-5">
        <Input label="Current password" type="password" value={current} onChange={setCurrent} required />
        <Input label="New password" type="password" value={next} onChange={setNext} required />
        <Input label="Repeat new password" type="password" value={confirm} onChange={setConfirm} required />
        <p className="m-0 text-[13px] text-fg-3">
          At least 10 characters with letters and digits, not containing your username.
          Other devices are signed out after the change.
        </p>
        {error && <p role="alert" className="m-0 text-sm text-risk-high">{error}</p>}
        <div>
          <Btn type="submit" disabled={saving || !current || !next || !confirm}>
            <KeyRound size={15} aria-hidden />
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
      <p className="m-0 mt-4 mb-4 text-fg-2">
        Your conversations with the assistant are kept so you can come back to them. You can delete them all here;
        today's question limit stays as it is.
      </p>
      <Btn variant="danger" size="sm" onClick={clear} disabled={isClearing}>
        <Trash2 size={14} aria-hidden /> {isClearing ? 'Deleting...' : 'Clear my conversations'}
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
      <Fields>
        <Field label="Full name" value={data?.fullName ?? user?.fullName} />
        <Field label="Username" value={data?.username ?? user?.username} />
        <Field label="Email" value={data?.email} />
        <Field label="Role" value={roleLabels[role]} />
      </Fields>
      <Note>Name and email are managed by an administrator in Staff.</Note>
    </>
  );
}

export function SettingsPage({ role }: { role: Role }) {
  return (
    <div className="max-w-[720px] mx-auto">
      <TopLine>Settings</TopLine>
      <h1 className="m-0 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.01em]">Settings</h1>
      <p className="m-0 mt-3 mb-4 text-[17px] text-fg-2">Your account and preferences.</p>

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

      {role !== 'admin' && <TelegramNotifications />}
      <Appearance />
      {/* Last, away from everyday settings; the shared demo account is refused by the server with a message */}
      {role === 'student' && <DeleteMyData />}
    </div>
  );
}

export default SettingsPage;
