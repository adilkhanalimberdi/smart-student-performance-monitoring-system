import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { PageHeader, RiskIndicator, Tabs, Table, TR, TD, Btn, EmptyState } from '../components';
import type { Page, Student, Enrollment, Course, Offering, Intervention, Alert } from '../types';
import { ChevronRight } from 'lucide-react';
import { cn } from '../utils/cn';

const students: Student[] = [];
const enrollments: Enrollment[] = [];
const courses: Course[] = [];
const offerings: Offering[] = [];
const interventions: Intervention[] = [];
const alerts: Alert[] = [];
const riskHistory: { week: string; score: number }[] = [];

// ---- Advisor Dashboard / Caseload ----
export function AdvisorDashboard({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  // Carlos Vega advises u1, u2, u3, u6
  const caseload = students.filter(s => s.advisorId === 'a1');
  const filtered = filter === 'all' ? caseload : caseload.filter(s => s.riskLevel === filter);
  const sorted = [...filtered].sort((a, b) => {
    const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return order[a.riskLevel] - order[b.riskLevel];
  });

  return (
    <div>
      <PageHeader
        title="My Caseload"
        description={`Carlos Vega · Academic Advisor · ${caseload.length} students assigned`}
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

      {sorted.length === 0 ? (
        <EmptyState
          title="You don't have any assigned students"
          description="No students have been assigned to your advisory caseload yet."
        />
      ) : (
        <Table headers={['Student', 'GPA', 'Risk Score', 'Risk Level', 'Open Interventions', '']}>
          {sorted.map(student => {
            const openInterventions = interventions.filter(i => i.studentId === student.id && i.status === 'open').length;
            return (
              <TR key={student.id} riskLevel={student.riskLevel} onClick={() => onNavigate('advisor-student-detail')}>
                <TD>
                  <div className="font-medium text-fg">{student.name}</div>
                  <div className="text-xs text-fg-muted">{student.email}</div>
                </TD>
                <TD mono>{student.gpa.toFixed(2)}</TD>
                <TD mono>{student.riskScore}</TD>
                <TD><RiskIndicator level={student.riskLevel} /></TD>
                <TD>
                  {openInterventions > 0 ? (
                    <span className="text-risk-medium font-medium text-xs">{openInterventions} open</span>
                  ) : (
                    <span className="text-fg-subtle text-xs">None</span>
                  )}
                </TD>
                <TD><ChevronRight size={13} className="text-fg-subtle" /></TD>
              </TR>
            );
          })}
        </Table>
      )}
    </div>
  );
}

// ---- Student Detail (Advisor view) ----
export function AdvisorStudentDetail({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const [tab, setTab] = useState('Overview');
  // Devon Callahan — high risk student
  const student = students.find(s => s.id === 'u2');
  const studentEnrollments = enrollments.filter(e => e.studentId === 'u2');

  if (!student) {
    return (
      <EmptyState
        title="You don't have any student selected"
        description="Select a student from your caseload to view academic details."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={student.name}
        description={`${student.email} · GPA: ${student.gpa.toFixed(2)}`}
        actions={<>
          <Btn variant="secondary" size="sm" onClick={() => onNavigate('advisor-interventions')}>Log Intervention</Btn>
        </>}
      />

      {/* Risk summary bar */}
      <div className="flex gap-0 border border-border border-l-[3px] border-l-risk-high rounded-[3px] bg-surface mb-6">
        <div className="px-5 py-3.5 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1">Risk Status</div>
          <RiskIndicator level={student.riskLevel} />
        </div>
        <div className="px-5 py-3.5 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1">Risk Score</div>
          <div className="text-lg font-semibold text-risk-high">{student.riskScore} / 100</div>
        </div>
        <div className="px-5 py-3.5 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1">GPA</div>
          <div className="text-lg font-semibold text-fg">{student.gpa.toFixed(2)}</div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1">Enrolled Courses</div>
          <div className="text-lg font-semibold text-fg">{studentEnrollments.length}</div>
        </div>
      </div>

      <Tabs tabs={['Overview', 'AI Insights', 'Alerts', 'Risk Trend']} active={tab} onChange={setTab} />

      {tab === 'Overview' && (
        studentEnrollments.length === 0 ? (
          <EmptyState
            title="You don't have any enrolled courses"
            description="This student is not currently enrolled in any courses."
          />
        ) : (
          <div>
            <Table headers={['Course', 'Score', 'Attendance', 'Risk']}>
              {studentEnrollments.map(enr => {
                const offering = offerings.find(o => o.id === enr.offeringId);
                const course = courses.find(c => c.id === offering?.courseId);
                if (!course) return null;
                return (
                  <TR key={enr.offeringId} riskLevel={enr.riskLevel}>
                    <TD>
                      <div className="font-medium text-fg">{course.code}</div>
                      <div className="text-xs text-fg-muted">{course.name}</div>
                    </TD>
                    <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
                    <TD>{enr.attendanceRate}%</TD>
                    <TD><RiskIndicator level={enr.riskLevel} /></TD>
                  </TR>
                );
              })}
            </Table>
          </div>
        )
      )}

      {tab === 'AI Insights' && <AIInsightsPanel studentName={student.name} riskLevel={student.riskLevel} />}

      {tab === 'Alerts' && (
        alerts.filter(a => a.userId === student.id).length === 0 ? (
          <EmptyState
            title="You don't have any alerts"
            description="No academic alerts have been triggered for this student."
          />
        ) : (
          <div className="flex flex-col border border-border rounded-[3px] overflow-hidden bg-surface">
            {alerts.filter(a => a.userId === student.id).map((a, i, arr) => (
              <div
                key={a.id}
                className={cn(
                  'px-4 py-3 flex gap-3 items-start',
                  i < arr.length - 1 && 'border-b border-border',
                  a.read ? 'bg-transparent' : 'bg-surface-muted'
                )}
              >
                <div
                  className={cn(
                    'w-1.5 h-1.5 rounded-full mt-1 shrink-0',
                    a.read ? 'bg-border' : 'bg-risk-high'
                  )}
                />
                <div>
                  <div className="text-[13px] mb-0.5 text-fg">{a.message}</div>
                  <div className="text-[11px] text-fg-muted">{a.date}</div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'Risk Trend' && (
        <div className="border border-border rounded-[3px] bg-surface pt-4 px-3 pb-2">
          <div className="text-xs font-medium text-fg-muted mb-3">Risk score over current term</div>
          <div className="h-[180px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={riskHistory} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-surface border border-border rounded-[2px] p-2 text-xs shadow-sm">
                        {label && <div className="font-medium text-fg mb-0.5">{label}</div>}
                        <div className="text-risk-high font-medium">Risk Score: {payload[0].value}</div>
                      </div>
                    );
                  }
                  return null;
                }} />
                <Line type="monotone" dataKey="score" stroke="var(--risk-high)" strokeWidth={2} dot={{ r: 3, fill: 'var(--risk-high)' }} name="Risk Score" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 px-3 py-2 bg-surface-muted rounded-[2px] text-xs text-fg-muted leading-relaxed">
            Risk score has increased significantly from week 4 to week 6. The primary contributing factors are attendance below 65% and current scores below 55% in two courses.
          </div>
        </div>
      )}
    </div>
  );
}

// ---- AI Insights Panel ----
function AIInsightsPanel({ studentName, riskLevel }: { studentName: string; riskLevel: string }) {
  void riskLevel;
  const [input, setInput] = useState('');

  const messages = [
    {
      id: 1,
      date: '2025-10-09 · System',
      text: `${studentName} has been flagged at HIGH risk. The primary drivers are an attendance rate of 61–65% across active courses, and current scores of 52–55% in MATH 201 and CS 310 — both below the 60% warning threshold. Two assignments (PS 2 in MATH 201, Lab 3 in CS 310) are missing or unsubmitted.`,
      suggestion: 'Suggested next step: Schedule an in-person meeting to identify barriers to attendance. Provide information on the withdrawal and incomplete grade policies before the drop deadline (Oct 31).',
    },
    {
      id: 2,
      date: '2025-10-01 · System',
      text: `Initial risk flag issued. Attendance in MATH 201 dropped below 70% for the first time this term. Grade average was still above 60% at this point.`,
      suggestion: 'Suggested next step: Send an outreach email to check in. No intervention logged at this time.',
    },
  ];

  return (
    <div>
      <div className="flex flex-col gap-3 mb-4">
        {messages.map(msg => (
          <div key={msg.id} className="border border-border rounded-[3px] bg-surface overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-border bg-surface-muted">
              <span className="text-[11px] text-fg-muted font-medium">{msg.date}</span>
            </div>
            <div className="px-3.5 py-3">
              <p className="text-[13px] leading-relaxed mb-2.5 text-fg">{msg.text}</p>
              <div className="text-xs leading-relaxed border-l-2 border-l-accent pl-2.5 text-fg-muted">
                {msg.suggestion}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Optional input surface */}
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Ask a follow-up question about this student…"
            rows={2}
            className="w-full px-2.5 py-2 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit resize-none leading-normal outline-none focus:border-accent"
          />
        </div>
        <Btn variant="primary" onClick={() => setInput('')}>Ask</Btn>
      </div>
      <p className="text-[11px] text-fg-subtle mt-1.5">
        Responses are generated from student data and are not a substitute for professional judgment.
      </p>
    </div>
  );
}

// ---- Interventions ----
export function Interventions() {
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const myInterventions = interventions.filter(i => i.advisorId === 'a1');
  const filtered = filter === 'all' ? myInterventions : myInterventions.filter(i => i.status === filter);

  return (
    <div>
      <PageHeader
        title="Interventions"
        description="Logged actions across your caseload"
        actions={<Btn variant="primary" size="sm" onClick={() => setShowForm(s => !s)}>
          {showForm ? 'Cancel' : '+ New Entry'}
        </Btn>}
      />

      {showForm && (
        <div className="border border-border rounded-[3px] p-5 mb-5 bg-surface">
          <div className="text-[13px] font-medium mb-3.5 text-fg">Log New Intervention</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">Student</label>
              <select className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent">
                <option>Devon Callahan</option>
                <option>Mara Osei</option>
                <option>Priya Nambiar</option>
                <option>Liam Oduya</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">Type</label>
              <select className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent">
                <option>Email</option>
                <option>Meeting</option>
                <option>Phone Call</option>
                <option>Referral</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-fg-muted block mb-1">Date</label>
              <input
                type="date"
                defaultValue="2025-11-03"
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent"
              />
            </div>
          </div>
          <div className="mb-3">
            <label className="text-xs font-medium text-fg-muted block mb-1">Notes</label>
            <textarea
              rows={3}
              placeholder="Describe the intervention taken…"
              className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit resize-y outline-none focus:border-accent"
            />
          </div>
          <div className="flex gap-2">
            <Btn variant="primary" size="sm">Save</Btn>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Btn>
          </div>
        </div>
      )}

      <div className="flex gap-1.5 mb-4">
        {(['all', 'open', 'resolved'] as const).map(f => (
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

      {filtered.length === 0 ? (
        <EmptyState
          title="You don't have any interventions"
          description="No intervention records found matching this filter."
        />
      ) : (
        <Table headers={['Date', 'Student', 'Type', 'Notes', 'Status']}>
          {filtered.map(intv => {
            const student = students.find(s => s.id === intv.studentId);
            return (
              <TR key={intv.id}>
                <TD muted>{intv.date}</TD>
                <TD><span className="font-medium text-fg">{student?.name}</span></TD>
                <TD muted>{intv.type}</TD>
                <TD><span className="text-xs text-fg-muted">{intv.notes.slice(0, 80)}…</span></TD>
                <TD>
                  <span
                    className={cn(
                      'text-[11px] font-medium px-1.5 py-0.5 border rounded-[2px]',
                      intv.status === 'open'
                        ? 'border-risk-medium text-risk-medium bg-risk-medium/10'
                        : 'border-risk-low text-risk-low bg-risk-low/10'
                    )}
                  >
                    {intv.status.charAt(0).toUpperCase() + intv.status.slice(1)}
                  </span>
                </TD>
              </TR>
            );
          })}
        </Table>
      )}
    </div>
  );
}

// ---- Advisor Alerts ----
export function AdvisorAlerts() {
  const advisorAlerts = alerts;

  return (
    <div>
      <PageHeader title="Alerts" description="Caseload notifications" />
      {advisorAlerts.length === 0 ? (
        <EmptyState
          title="You don't have any alerts"
          description="No notifications for your caseload at this time."
        />
      ) : (
        <div className="flex flex-col border border-border rounded-[3px] overflow-hidden bg-surface">
          {advisorAlerts.map((a, i) => (
            <div
              key={a.id}
              className={cn(
                'flex gap-3 items-start px-4 py-3',
                i < advisorAlerts.length - 1 && 'border-b border-border',
                a.read ? 'bg-transparent' : 'bg-surface-muted'
              )}
            >
              <div
                className={cn(
                  'w-1.5 h-1.5 rounded-full mt-1 shrink-0',
                  a.read
                    ? 'bg-border'
                    : a.category === 'risk'
                    ? 'bg-risk-high'
                    : 'bg-risk-medium'
                )}
              />
              <div>
                <div className="text-[13px] mb-0.5 text-fg">{a.message}</div>
                <div className="text-[11px] text-fg-muted">{a.date}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
