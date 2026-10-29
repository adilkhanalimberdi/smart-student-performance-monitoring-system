import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import {
  PageHeader, RiskIndicator, Tabs, Table, TR, TD, Btn, EmptyState,
  FetchedAt, LoadingBox, ErrorBox, SduSyncSummary, SduNotReady, SduUnavailable,
} from '../components';
import type { SduConnectionStatus } from '../types';
import { advisorService } from '../service';
import { toRiskLevel, useLoad, fmtNum, fmtDateTime, sduPending, sduFailed, sduDatasetReady } from '../utils';
import { cn } from '../utils/cn';
import {
  RiskAndGpa, CurrentCourses, RiskTrend, AlertList, MarkAllReadButton, GradesTable, TranscriptTable,
} from './StudentPages';

export function SduStatusLabel({ status }: { status: SduConnectionStatus | null }) {
  if (status === 'CONNECTED') return <span className="text-xs font-medium text-risk-low">Connected</span>;
  if (!status) return <span className="text-xs text-fg-subtle">Never connected</span>;
  const label = status === 'REVOKED' ? 'Disconnected' : status === 'EXPIRED' ? 'Expired' : 'Reconnect needed';
  return <span className="text-xs font-medium text-risk-high">{label}</span>;
}

// ---- Advisor caseload ----
export function AdvisorDashboard({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const { data, error, loading, reload } = useLoad(async () => {
    const students = await advisorService.getStudents();
    // The list API has no risk freshness flag. Verify scores against the existing detail contract.
    return Promise.all(students.map(async student => {
      if (student.riskScore == null || Number(student.riskScore) > 0) return student;
      try {
        const detail = await advisorService.getStudent(student.id);
        const known = detail.sdu.riskUpToDate || detail.sdu.lastSuccessAt || detail.riskHistory.length > 0;
        return { ...student, riskScore: known ? detail.student.riskScore : null };
      } catch {
        return { ...student, riskScore: null };
      }
    }));
  });

  const students = data || [];
  const filtered = filter === 'all' ? students : students.filter(s => toRiskLevel(s.riskLevel) === filter);

  return (
    <div>
      <PageHeader
        title="My Students"
        description={`${students.length} students assigned · sorted by risk`}
      />

      <div className="flex gap-1.5 mb-4">
        {(['all', 'high', 'medium', 'low'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
              filter === f
                ? 'bg-surface-muted text-fg border-border font-medium'
                : 'bg-transparent text-fg-muted border-border font-normal hover:text-fg'
            )}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingBox label="Loading your students..." />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={students.length === 0 ? "You don't have any assigned students" : 'No students match this filter'}
          description={students.length === 0 ? 'An administrator assigns students to advisors.' : undefined}
        />
      ) : (
        <Table headers={['Student', 'Program', 'GPA', 'Risk Score', 'Risk Level', 'SDU', 'Last attempt', '']}>
          {filtered.map(student => (
            <TR key={student.id} riskLevel={student.riskScore != null ? toRiskLevel(student.riskLevel) : undefined}>
              <TD>
                <button type="button" className="font-medium text-fg hover:underline focus-visible:outline-2 focus-visible:outline-accent cursor-pointer" onClick={() => onOpenStudent(student.id)}>{student.fullName}</button>
                <div className="text-xs text-fg-muted">{student.sduStudentId || '—'}</div>
              </TD>
              <TD muted>{student.program || '—'}</TD>
              <TD mono>{fmtNum(student.cumulativeGpa, 2)}</TD>
              <TD mono>{fmtNum(student.riskScore)}</TD>
              <TD>{student.riskScore != null ? <RiskIndicator level={toRiskLevel(student.riskLevel)} /> : '—'}</TD>
              <TD><SduStatusLabel status={student.sduStatus} /></TD>
              <TD muted>{fmtDateTime(student.lastSyncAt)}</TD>
              <TD><ChevronRight size={13} className="text-fg-subtle" /></TD>
            </TR>
          ))}
        </Table>
      )}
    </div>
  );
}

// ---- One student, as the advisor sees them ----
export function AdvisorStudentDetail({ studentId, onBack }: { studentId: string | null; onBack: () => void }) {
  const [tab, setTab] = useState('Overview');

  if (!studentId) {
    return (
      <div>
        <PageHeader title="Student Detail" />
        <EmptyState title="No student selected" description="Pick a student from My Students." />
      </div>
    );
  }

  return <StudentDetailBody key={studentId} studentId={studentId} tab={tab} onTab={setTab} onBack={onBack} />;
}

function StudentDetailBody({ studentId, tab, onTab, onBack }: {
  studentId: string;
  tab: string;
  onTab: (t: string) => void;
  onBack: () => void;
}) {
  const dashboard = useLoad(() => advisorService.getStudent(studentId), [studentId]);
  const grades = useLoad(
    () => Promise.all([advisorService.getGrades(studentId), advisorService.getAbsences(studentId)]),
    [studentId]
  );
  const transcript = useLoad(() => advisorService.getTranscript(studentId), [studentId]);
  const reloadDashboard = dashboard.reload;
  const reloadGrades = grades.reload;
  const reloadTranscript = transcript.reload;
  const syncing = dashboard.data?.sdu.syncing;
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        reloadDashboard(); reloadGrades(); reloadTranscript();
      }
    }, syncing ? 2000 : 30000);
    return () => window.clearInterval(timer);
  }, [syncing, reloadDashboard, reloadGrades, reloadTranscript]);

  if (dashboard.loading && !dashboard.data) return <LoadingBox label="Loading student..." />;
  if (dashboard.error && !dashboard.data) return <ErrorBox message={dashboard.error} onRetry={dashboard.reload} />;
  if (!dashboard.data) return null;

  const data = dashboard.data;
  const { student, sdu } = data;

  return (
    <div>
      <PageHeader
        title={student.fullName}
        description={[student.sduStudentId, student.program, student.email].filter(Boolean).join(' · ')}
        actions={
          <Btn variant="secondary" size="sm" onClick={onBack}>
            <ArrowLeft size={13} /> Back
          </Btn>
        }
      />

      {!sdu.connected && (
        <div className="p-3 mb-5 border border-risk-medium/40 bg-risk-medium/5 rounded-[3px] text-xs text-fg">
          This student's SDU connection is not active, so the data below may be out of date
          (last synced {fmtDateTime(sdu.lastSuccessAt)}). Ask them to sign in with SDU again.
        </div>
      )}

      <SduSyncSummary status={sdu} />
      <Tabs tabs={['Overview', 'Grades & Absences', 'Transcript']} active={tab} onChange={onTab} />

      {tab === 'Overview' && (
        <>
          <RiskAndGpa dashboard={data} />
          <CurrentCourses courses={data.courses} period={data.currentPeriod} fetchedAt={data.fetchedAt} sdu={sdu} />
          <RiskTrend points={data.riskHistory} pending={sduPending(sdu)} />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3">Student Alerts</div>
          <AlertList alerts={data.alerts} />
        </>
      )}

      {tab === 'Grades & Absences' && (
        grades.loading && !grades.data ? <LoadingBox headers={['Course', 'Term', 'Grade', 'Letter', 'Final', 'Credits', 'ECTS', 'Absences']} /> : grades.error ? <ErrorBox message={grades.error} onRetry={grades.reload} />
          : grades.data && grades.data[0].items.length + grades.data[1].items.length === 0 && !sduDatasetReady(sdu, 'grades', 'attendance')
            ? sduPending(sdu) ? <LoadingBox label="Syncing grades and absences..." /> : sduFailed(sdu, 'grades', 'attendance') ? <SduUnavailable what="grades and absences" /> : <SduNotReady />
          : grades.data && (
            <>
              <div className="mb-3"><FetchedAt value={grades.data[0].fetchedAt} /></div>
              <GradesTable grades={grades.data[0].items} absences={grades.data[1].items} />
            </>
          )
      )}

      {tab === 'Transcript' && (
        transcript.loading && !transcript.data ? <LoadingBox /> : transcript.error
          ? <ErrorBox message={transcript.error} onRetry={transcript.reload} />
          : !transcript.data?.items.length && !sduDatasetReady(sdu, 'transcript')
            ? sduPending(sdu) ? <LoadingBox label="Syncing transcript..." /> : sduFailed(sdu, 'transcript') ? <SduUnavailable what="transcript" /> : <SduNotReady />
          : <TranscriptTable items={transcript.data?.items || []} />
      )}
    </div>
  );
}

// ---- Advisor alerts ----
export function AdvisorAlerts({ onOpenStudent }: { onOpenStudent: (id: string) => void }) {
  const { data, error, loading, reload } = useLoad(() => advisorService.getAlerts());

  return (
    <div>
      <PageHeader
        title="Alerts"
        description="Risk changes and absence limits of your students"
        actions={<MarkAllReadButton alerts={data} onDone={reload} />}
      />
      {loading && !data ? <LoadingBox /> : error ? <ErrorBox message={error} onRetry={reload} />
        : <AlertList alerts={data || []} onOpenStudent={onOpenStudent} />}
    </div>
  );
}
