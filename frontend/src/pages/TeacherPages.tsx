import { useState } from 'react';
import { PageHeader, RiskIndicator, Tabs, Table, TR, TD, EmptyState, Btn } from '../components/ui';
import { courses, offerings, enrollments, assignments, grades, students } from '../data';
import type { Page, AttendanceStatus } from '../types';
import { ChevronRight } from 'lucide-react';
import { cn } from '../utils/cn';

// ---- Teacher Dashboard ----
export function TeacherDashboard({ onNavigate }: { onNavigate: (p: Page) => void }) {
  // Dr. Sandra Reyes teaches o1 (MATH 201) and o4 (PHYS 101)
  const myOfferings = offerings.filter(o => o.teacherId === 't1');

  return (
    <div>
      <PageHeader title="Dashboard" description="Dr. Sandra Reyes · Fall 2025" />

      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
        My Offerings
      </div>

      <Table headers={['Course', 'Term', 'Section', 'Enrolled', 'At Risk', '']}>
        {myOfferings.map(off => {
          const course = courses.find(c => c.id === off.courseId);
          const offEnrollments = enrollments.filter(e => e.offeringId === off.id);
          const atRisk = offEnrollments.filter(e => e.riskLevel === 'high').length;
          if (!course) return null;
          return (
            <TR key={off.id} onClick={() => onNavigate('teacher-offering-detail')}>
              <TD>
                <div className="font-medium text-fg">{course.code}</div>
                <div className="text-xs text-fg-muted">{course.name}</div>
              </TD>
              <TD muted>{off.term}</TD>
              <TD muted>Section {off.section}</TD>
              <TD muted right>{off.enrollmentCount}</TD>
              <TD>
                {atRisk > 0 ? (
                  <span className="text-risk-high font-medium text-xs">{atRisk} high</span>
                ) : (
                  <span className="text-risk-low text-xs">None</span>
                )}
              </TD>
              <TD><ChevronRight size={13} className="text-fg-subtle" /></TD>
            </TR>
          );
        })}
      </Table>

      <div className="mt-8">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Quick Actions
        </div>
        <div className="flex gap-2">
          <Btn variant="secondary" onClick={() => onNavigate('teacher-attendance')}>Mark Attendance</Btn>
          <Btn variant="secondary" onClick={() => onNavigate('teacher-gradebook')}>Open Gradebook</Btn>
          <Btn variant="secondary" onClick={() => onNavigate('teacher-risk-view')}>View Risk Report</Btn>
        </div>
      </div>
    </div>
  );
}

// ---- Offering Detail ----
export function OfferingDetail({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const [tab, setTab] = useState('Roster');
  const offering = offerings[0]; // MATH 201
  const course = courses[0];
  const offEnrollments = enrollments.filter(e => e.offeringId === offering.id);

  return (
    <div>
      <PageHeader
        title={`${course.code} — ${course.name}`}
        description={`${offering.term} · Section ${offering.section} · ${offering.enrollmentCount} enrolled`}
        actions={<>
          <Btn variant="secondary" size="sm" onClick={() => onNavigate('teacher-gradebook')}>Gradebook</Btn>
          <Btn variant="secondary" size="sm" onClick={() => onNavigate('teacher-attendance')}>Mark Attendance</Btn>
        </>}
      />

      <Tabs tabs={['Roster', 'Assignments', 'Attendance']} active={tab} onChange={setTab} />

      {tab === 'Roster' && (
        <Table headers={['Student', 'Current Score', 'Attendance', 'Risk']}>
          {offEnrollments.map(enr => {
            const student = students.find(s => s.id === enr.studentId);
            if (!student) return null;
            return (
              <TR key={enr.studentId} riskLevel={enr.riskLevel}>
                <TD>
                  <div className="font-medium text-fg">{student.name}</div>
                  <div className="text-xs text-fg-muted">{student.email}</div>
                </TD>
                <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
                <TD>{enr.attendanceRate}%</TD>
                <TD><RiskIndicator level={enr.riskLevel} /></TD>
              </TR>
            );
          })}
        </Table>
      )}

      {tab === 'Assignments' && (
        <Table headers={['Assignment', 'Weight', 'Max Score', 'Due Date']}>
          {assignments.filter(a => a.offeringId === offering.id).map(a => (
            <TR key={a.id}>
              <TD>{a.name}</TD>
              <TD muted>{a.weight}%</TD>
              <TD muted right>{a.maxScore}</TD>
              <TD muted>{a.dueDate}</TD>
            </TR>
          ))}
        </Table>
      )}

      {tab === 'Attendance' && (
        <EmptyState title="No sessions recorded yet" description="Use the Attendance Marking tool to record session attendance." />
      )}
    </div>
  );
}

// ---- Gradebook ----
export function Gradebook() {
  const offering = offerings[0]; // MATH 201
  const course = courses[0];
  const offAssignments = assignments.filter(a => a.offeringId === offering.id);
  const offEnrollments = enrollments.filter(e => e.offeringId === offering.id);

  return (
    <div>
      <PageHeader
        title="Gradebook"
        description={`${course.code} — ${course.name} · ${offering.term} · Section ${offering.section}`}
        actions={<Btn variant="primary" size="sm">Save Changes</Btn>}
      />

      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[700px]">
          <thead>
            <tr>
              <th className="px-3 py-2 text-left text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface sticky left-0 min-w-[180px]">
                Student
              </th>
              {offAssignments.map(a => (
                <th key={a.id} className="px-3 py-2 text-center text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface min-w-[110px]">
                  <div>{a.name}</div>
                  <div className="font-normal normal-case tracking-normal mt-0.5 text-fg-muted">{a.weight}% · /{a.maxScore}</div>
                </th>
              ))}
              <th className="px-3 py-2 text-right text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface min-w-[80px]">
                Current
              </th>
            </tr>
          </thead>
          <tbody>
            {offEnrollments.map(enr => {
              const student = students.find(s => s.id === enr.studentId);
              if (!student) return null;
              return (
                <tr
                  key={enr.studentId}
                  className="border-b border-border hover:bg-row-hover transition-colors"
                >
                  <td className="px-3 py-2 sticky left-0 bg-surface font-medium text-[13px] text-fg">
                    {student.name}
                  </td>
                  {offAssignments.map(a => {
                    const g = grades.find(gr => gr.studentId === enr.studentId && gr.assignmentId === a.id);
                    return (
                      <td key={a.id} className="px-3 py-2 text-center">
                        {g ? (
                          g.score !== null ? (
                            <input
                              type="number"
                              defaultValue={g.score}
                              min={0}
                              max={a.maxScore}
                              className="w-14 text-center border border-border rounded-[2px] bg-surface text-fg px-1.5 py-0.5 text-xs font-inherit outline-none focus:border-accent"
                            />
                          ) : (
                            <span className="text-fg-subtle text-xs">—</span>
                          )
                        ) : (
                          <span className="text-fg-subtle text-xs">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-medium text-fg">
                    {enr.currentScore !== null ? `${enr.currentScore}%` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---- Attendance Marking ----
export function AttendanceMarking() {
  const offering = offerings[0];
  const course = courses[0];
  const offEnrollments = enrollments.filter(e => e.offeringId === offering.id);
  const [date, setDate] = useState('2025-11-03');
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    Object.fromEntries(offEnrollments.map(e => [e.studentId, 'present']))
  );

  const statusOptions: AttendanceStatus[] = ['present', 'absent', 'excused', 'late'];

  function markAll(s: AttendanceStatus) {
    setStatuses(Object.fromEntries(offEnrollments.map(e => [e.studentId, s])));
  }

  const getStatusButtonClass = (isActive: boolean, status: AttendanceStatus) => {
    if (!isActive) {
      return 'border-border text-fg-muted font-normal hover:bg-surface-muted';
    }
    switch (status) {
      case 'present':
        return 'border-risk-low text-risk-low font-semibold bg-risk-low/10';
      case 'absent':
        return 'border-risk-high text-risk-high font-semibold bg-risk-high/10';
      case 'excused':
      case 'late':
        return 'border-risk-medium text-risk-medium font-semibold bg-risk-medium/10';
    }
  };

  return (
    <div>
      <PageHeader
        title="Mark Attendance"
        description={`${course.code} — ${course.name} · Section ${offering.section}`}
        actions={<Btn variant="primary">Save Session</Btn>}
      />

      <div className="flex items-center gap-4 mb-5">
        <div>
          <label className="text-xs font-medium text-fg-muted block mb-1">Session Date</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="px-2.5 py-1 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent"
          />
        </div>
        <div>
          <div className="text-xs font-medium text-fg-muted mb-1">Mark All</div>
          <div className="flex gap-1.5">
            {statusOptions.map(s => (
              <Btn key={s} variant="secondary" size="sm" onClick={() => markAll(s)}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </Btn>
            ))}
          </div>
        </div>
      </div>

      <Table headers={['Student', 'Status']}>
        {offEnrollments.map(enr => {
          const student = students.find(s => s.id === enr.studentId);
          if (!student) return null;
          const current = statuses[enr.studentId] || 'present';
          return (
            <TR key={enr.studentId}>
              <TD>
                <div className="font-medium text-fg">{student.name}</div>
                <div className="text-xs text-fg-muted">{student.email}</div>
              </TD>
              <TD>
                <div className="flex gap-1.5">
                  {statusOptions.map(s => {
                    const isActive = current === s;
                    return (
                      <button
                        key={s}
                        onClick={() => setStatuses(prev => ({ ...prev, [enr.studentId]: s }))}
                        className={cn(
                          'px-2.5 py-0.5 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
                          getStatusButtonClass(isActive, s)
                        )}
                      >
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </button>
                    );
                  })}
                </div>
              </TD>
            </TR>
          );
        })}
      </Table>
    </div>
  );
}

// ---- Risk-sorted class view ----
export function TeacherRiskView() {
  const offering = offerings[0];
  const course = courses[0];
  const offEnrollments = [...enrollments.filter(e => e.offeringId === offering.id)].sort((a, b) => {
    const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return order[a.riskLevel] - order[b.riskLevel];
  });

  return (
    <div>
      <PageHeader
        title="Risk View"
        description={`${course.code} — ${course.name} · sorted by risk level`}
      />

      <Table headers={['Student', 'Score', 'Attendance', 'Risk Score', 'Risk Level']}>
        {offEnrollments.map(enr => {
          const student = students.find(s => s.id === enr.studentId);
          if (!student) return null;
          return (
            <TR key={enr.studentId} riskLevel={enr.riskLevel}>
              <TD>
                <div className="font-medium text-fg">{student.name}</div>
                <div className="text-xs text-fg-muted">{student.email}</div>
              </TD>
              <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
              <TD>{enr.attendanceRate}%</TD>
              <TD mono>{student.riskScore}</TD>
              <TD><RiskIndicator level={enr.riskLevel} /></TD>
            </TR>
          );
        })}
      </Table>
    </div>
  );
}
