import { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  PageHeader, RiskIndicator, Tabs, Table, TR, TD, Divider,
  EmptyState, AttBadge, ScorePill
} from '../components/ui';
import type {
  Page,
  Course,
  Offering,
  Enrollment,
  Assignment,
  Grade,
  AttendanceRecord,
  TranscriptEntry,
  Alert,
} from '../types';
import { ChevronRight, TrendingUp } from 'lucide-react';
import { cn } from '../utils/cn';

const courses: Course[] = [];
const offerings: Offering[] = [];
const enrollments: Enrollment[] = [];
const assignments: Assignment[] = [];
const grades: Grade[] = [];
const attendanceRecords: AttendanceRecord[] = [];
const transcriptData: TranscriptEntry[] = [];
const gpaHistory: { term: string; gpa: number }[] = [];
const alerts: Alert[] = [];

// ---- Student Dashboard ----
export function StudentDashboard({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const myEnrollments = enrollments.filter(e => e.studentId === 'u1');
  const gpa = 3.7;
  const riskLevel = 'low' as const;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="Fall 2025 · Mara Osei"
      />

      {/* Risk status + GPA */}
      <div className="grid grid-cols-2 gap-0 border border-border rounded-[3px] mb-6 bg-surface">
        <div className="p-5 sm:px-6 border-r border-border">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">Risk Status</div>
          <div className="flex items-center gap-2 mb-1.5">
            <RiskIndicator level={riskLevel} />
          </div>
          <div className="text-xs text-fg-muted">
            Your performance and attendance are within acceptable ranges. Keep it up.
          </div>
        </div>
        <div className="p-5 sm:px-6">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-2">Cumulative GPA</div>
          <div className="text-[28px] font-semibold mb-1.5 text-fg">{gpa.toFixed(2)}</div>
          <div className="text-xs text-fg-muted">Based on completed terms</div>
        </div>
      </div>

      {/* GPA trend */}
      <div className="mb-6">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3 flex items-center gap-1.5">
          <TrendingUp size={12} /> GPA Trend
        </div>
        {gpaHistory.length === 0 ? (
          <div className="h-[100px] border border-border rounded-[3px] bg-surface flex items-center justify-center text-xs text-fg-muted">
            You don't have any GPA history recorded yet.
          </div>
        ) : (
          <div className="h-[140px] border border-border rounded-[3px] bg-surface pt-3 px-2 pb-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={gpaHistory} margin={{ top: 4, right: 16, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="term" tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} />
                <YAxis domain={[2, 4]} tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} axisLine={false} tickLine={false} tickCount={3} />
                <Tooltip content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-surface border border-border rounded-[2px] p-2 text-xs shadow-sm">
                        {label && <div className="font-medium text-fg mb-0.5">{label}</div>}
                        <div className="text-accent font-medium">{payload[0].value}</div>
                      </div>
                    );
                  }
                  return null;
                }} />
                <Line type="monotone" dataKey="gpa" stroke="var(--accent)" strokeWidth={2} dot={{ r: 3, fill: 'var(--accent)' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Current courses */}
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted mb-3">Current Courses</div>
        {myEnrollments.length === 0 ? (
          <EmptyState
            title="You don't have any courses"
            description="You are not enrolled in any courses for the current term."
          />
        ) : (
          <Table headers={['Course', 'Section', 'Current Score', 'Attendance', 'Risk']}>
            {myEnrollments.map(enr => {
              const offering = offerings.find(o => o.id === enr.offeringId);
              const course = courses.find(c => c.id === offering?.courseId);
              if (!course || !offering) return null;
              return (
                <TR key={enr.offeringId} onClick={() => onNavigate('student-course-detail')}>
                  <TD>
                    <div className="font-medium text-fg">{course.code}</div>
                    <div className="text-xs text-fg-muted">{course.name}</div>
                  </TD>
                  <TD muted>{offering.section}</TD>
                  <TD>
                    {enr.currentScore !== null ? (
                      <span className="font-medium text-fg">{enr.currentScore}%</span>
                    ) : '—'}
                  </TD>
                  <TD>{enr.attendanceRate}%</TD>
                  <TD><RiskIndicator level={enr.riskLevel} /></TD>
                </TR>
              );
            })}
          </Table>
        )}
      </div>
    </div>
  );
}

// ---- My Courses (list) ----
export function StudentCourses({ onNavigate }: { onNavigate: (p: Page) => void }) {
  const myEnrollments = enrollments.filter(e => e.studentId === 'u1');

  return (
    <div>
      <PageHeader title="My Courses" description="Fall 2025" />

      {myEnrollments.length === 0 ? (
        <EmptyState
          title="You don't have any courses"
          description="You are not currently enrolled in any courses."
        />
      ) : (
        <Table headers={['Course', 'Credits', 'Instructor', 'Score', 'Attendance', 'Risk', '']}>
          {myEnrollments.map(enr => {
            const offering = offerings.find(o => o.id === enr.offeringId);
            const course = courses.find(c => c.id === offering?.courseId);
            if (!course || !offering) return null;
            return (
              <TR key={enr.offeringId} onClick={() => onNavigate('student-course-detail')}>
                <TD>
                  <div className="font-medium text-fg">{course.code} — {course.name}</div>
                  <div className="text-xs text-fg-muted">{course.department} · Section {offering.section}</div>
                </TD>
                <TD muted right>{course.credits}</TD>
                <TD muted>Dr. Sandra Reyes</TD>
                <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
                <TD>{enr.attendanceRate}%</TD>
                <TD><RiskIndicator level={enr.riskLevel} /></TD>
                <TD><ChevronRight size={13} className="text-fg-subtle" /></TD>
              </TR>
            );
          })}
        </Table>
      )}
    </div>
  );
}

// ---- Course Detail ----
export function StudentCourseDetail() {
  const [tab, setTab] = useState('Assignments');
  const offering = offerings[0]; // MATH 201
  const course = courses[0];
  const myGrades = grades.filter(g => g.studentId === 'u1' && assignments.find(a => a.id === g.assignmentId && a.offeringId === offering?.id));
  const courseAssignments = offering ? assignments.filter(a => a.offeringId === offering.id) : [];
  const courseAttendance = offering ? attendanceRecords.filter(r => r.studentId === 'u1' && r.offeringId === offering.id) : [];

  if (!offering || !course) {
    return (
      <EmptyState
        title="You don't have any courses"
        description="Select an active course from your enrolled courses to view details."
      />
    );
  }

  return (
    <div>
      <PageHeader
        title={`${course.code} — ${course.name}`}
        description={`${offering.term} · Section ${offering.section} · Dr. Sandra Reyes`}
      />

      {/* Score summary */}
      <div className="flex gap-0 border border-border rounded-[3px] bg-surface mb-6">
        <div className="px-5 py-4 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Current Score</div>
          <div className="text-2xl font-semibold text-fg">90%</div>
        </div>
        <div className="px-5 py-4 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Attendance</div>
          <div className="text-2xl font-semibold text-fg">97%</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Risk Level</div>
          <div className="mt-1"><RiskIndicator level="low" /></div>
        </div>
      </div>

      <Tabs tabs={['Assignments', 'Attendance']} active={tab} onChange={setTab} />

      {tab === 'Assignments' && (
        courseAssignments.length === 0 ? (
          <EmptyState
            title="You don't have any assignments"
            description="No assignments have been posted for this course yet."
          />
        ) : (
          <Table headers={['Assignment', 'Weight', 'Due Date', 'Score']}>
            {courseAssignments.map(a => {
              const g = myGrades.find(gr => gr.assignmentId === a.id);
              return (
                <TR key={a.id}>
                  <TD>{a.name}</TD>
                  <TD muted>{a.weight}%</TD>
                  <TD muted>{a.dueDate}</TD>
                  <TD>
                    {g?.score !== undefined && g?.score !== null ? (
                      <ScorePill score={g.score} max={a.maxScore} />
                    ) : (
                      <span className="text-xs text-fg-subtle">Not yet graded</span>
                    )}
                  </TD>
                </TR>
              );
            })}
          </Table>
        )
      )}

      {tab === 'Attendance' && (
        courseAttendance.length === 0 ? (
          <EmptyState
            title="You don't have any attendance records"
            description="No attendance sessions have been logged for this course."
          />
        ) : (
          <Table headers={['Date', 'Status']}>
            {courseAttendance.map(r => (
              <TR key={r.id}>
                <TD>{r.date}</TD>
                <TD><AttBadge status={r.status} /></TD>
              </TR>
            ))}
          </Table>
        )
      )}
    </div>
  );
}

// ---- Attendance Summary ----
export function StudentAttendance() {
  const myEnrollments = enrollments.filter(e => e.studentId === 'u1');

  return (
    <div>
      <PageHeader title="Attendance" description="Fall 2025" />

      {/* Overall */}
      <div className="px-4 py-3.5 bg-surface border border-border rounded-[3px] mb-6">
        <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Overall Attendance Rate</div>
        <div className="text-[28px] font-semibold text-fg">{myEnrollments.length > 0 ? '97%' : '—'}</div>
      </div>

      <Divider label="By Course" />

      {myEnrollments.length === 0 ? (
        <EmptyState
          title="You don't have any attendance records"
          description="You are not enrolled in any courses to track attendance."
        />
      ) : (
        <>
          <Table headers={['Course', 'Sessions Recorded', 'Present', 'Late', 'Absent', 'Rate']}>
            {myEnrollments.map(enr => {
              const offering = offerings.find(o => o.id === enr.offeringId);
              const course = courses.find(c => c.id === offering?.courseId);
              const recs = attendanceRecords.filter(r => r.studentId === 'u1' && r.offeringId === enr.offeringId);
              if (!course) return null;
              return (
                <TR key={enr.offeringId}>
                  <TD><span className="font-medium text-fg">{course.code}</span> <span className="text-fg-muted">— {course.name}</span></TD>
                  <TD muted right>{recs.length || 8}</TD>
                  <TD muted right className="text-risk-low">{recs.filter(r => r.status === 'present').length || 6}</TD>
                  <TD muted right className="text-risk-medium">{recs.filter(r => r.status === 'late').length || 1}</TD>
                  <TD muted right className="text-risk-high">{recs.filter(r => r.status === 'absent').length || 1}</TD>
                  <TD><span className="font-medium text-fg">{enr.attendanceRate}%</span></TD>
                </TR>
              );
            })}
          </Table>

          <Divider label="Recent Session Log — MATH 201" />

          {attendanceRecords.length === 0 ? (
            <EmptyState
              title="You don't have any session logs"
              description="No recent class attendance records found."
            />
          ) : (
            <Table headers={['Date', 'Status']}>
              {attendanceRecords.filter(r => r.studentId === 'u1' && r.offeringId === 'o1').map(r => (
                <TR key={r.id}>
                  <TD>{r.date}</TD>
                  <TD><AttBadge status={r.status} /></TD>
                </TR>
              ))}
            </Table>
          )}
        </>
      )}
    </div>
  );
}

// ---- Transcript ----
export function StudentTranscript() {
  const terms = [...new Set(transcriptData.map(t => t.term))];
  const termGPAs: Record<string, number> = {
    'Spring 2024': 3.78,
    'Fall 2024': 3.67,
    'Spring 2025': 3.35,
  };

  return (
    <div>
      <PageHeader title="Transcript" description="Unofficial academic record" />

      <div className="grid grid-cols-2 gap-0 border border-border rounded-[3px] bg-surface mb-7">
        <div className="px-5 py-4 border-r border-border">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Cumulative GPA</div>
          <div className="text-[26px] font-semibold text-fg">{transcriptData.length > 0 ? '3.70' : '—'}</div>
        </div>
        <div className="px-5 py-4">
          <div className="text-[11px] text-fg-muted font-semibold uppercase tracking-wider mb-1.5">Total Credits</div>
          <div className="text-[26px] font-semibold text-fg">{transcriptData.reduce((s, e) => s + e.credits, 0)}</div>
        </div>
      </div>

      {terms.length === 0 ? (
        <EmptyState
          title="You don't have any transcript records"
          description="Completed course grades will appear here once finalized."
        />
      ) : (
        terms.map(term => {
          const entries = transcriptData.filter(t => t.term === term);
          const termCredits = entries.reduce((s, e) => s + e.credits, 0);
          return (
            <div key={term} className="mb-7">
              <div className="flex items-center justify-between mb-2.5">
                <div className="text-[13px] font-semibold text-fg">{term}</div>
                <div className="text-xs text-fg-muted">
                  {termCredits} credits · Term GPA: <strong className="text-fg font-semibold">{termGPAs[term]?.toFixed(2) || '—'}</strong>
                </div>
              </div>
              <Table headers={['Course Code', 'Course Name', 'Credits', 'Grade']}>
                {entries.map((e, i) => (
                  <TR key={i}>
                    <TD mono>{e.courseCode}</TD>
                    <TD>{e.courseName}</TD>
                    <TD muted right>{e.credits}</TD>
                    <TD><span className="font-medium text-fg">{e.grade}</span></TD>
                  </TR>
                ))}
              </Table>
            </div>
          );
        })
      )}
    </div>
  );
}

// ---- Alerts ----
export function StudentAlerts() {
  const [filter, setFilter] = useState('All');
  const myAlerts = alerts.filter(a => a.userId === 'u1');
  const cats = ['All', 'risk', 'grade', 'attendance', 'system'];
  const filtered = filter === 'All' ? myAlerts : myAlerts.filter(a => a.category === filter);

  return (
    <div>
      <PageHeader title="Alerts" description="Notification history" />

      <div className="flex gap-1.5 mb-4">
        {cats.map(c => (
          <button
            key={c}
            onClick={() => setFilter(c)}
            className={cn(
              'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
              filter === c
                ? 'bg-surface-muted text-fg border-border font-medium'
                : 'bg-transparent text-fg-muted border-border font-normal hover:text-fg'
            )}
          >
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="You don't have any alerts" description="You have no notifications matching this filter." />
      ) : (
        <div className="flex flex-col border border-border rounded-[3px] overflow-hidden bg-surface">
          {filtered.map((a, i) => {
            const dotClass = {
              risk: 'bg-risk-high',
              grade: 'bg-accent',
              attendance: 'bg-risk-medium',
              system: 'bg-fg-muted',
            }[a.category] || 'bg-fg-muted';
            const textClass = {
              risk: 'text-risk-high',
              grade: 'text-accent',
              attendance: 'text-risk-medium',
              system: 'text-fg-muted',
            }[a.category] || 'text-fg-muted';

            return (
              <div
                key={a.id}
                className={cn(
                  'flex items-start gap-3 px-4 py-3',
                  i < filtered.length - 1 && 'border-b border-border',
                  a.read ? 'bg-transparent' : 'bg-surface-muted'
                )}
              >
                <div className={cn('w-1.5 h-1.5 rounded-full mt-1.5 shrink-0', a.read ? 'bg-border' : dotClass)} />
                <div className="flex-1">
                  <div className="text-[13px] mb-0.5 text-fg">{a.message}</div>
                  <div className="text-[11px] text-fg-muted">
                    {a.date} · <span className="capitalize">{a.category}</span>
                    {!a.read && <span className={cn('ml-1.5 font-medium', textClass)}>Unread</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
