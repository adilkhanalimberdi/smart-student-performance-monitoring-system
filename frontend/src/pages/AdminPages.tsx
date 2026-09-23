import { useState } from 'react';
import { PageHeader, StatRow, Table, TR, TD, Divider, Btn, Input, Select, EmptyState } from '../components';
import type { Role, User, Course, Offering, Student, Enrollment } from '../types';
import { cn } from '../utils/cn';

const users: User[] = [];
const courses: Course[] = [];
const offerings: Offering[] = [];
const students: Student[] = [];
const enrollments: Enrollment[] = [];

// ---- Admin Overview ----
export function AdminOverview() {
  const studentCount = users.filter(u => u.role === 'student').length;
  const teacherCount = users.filter(u => u.role === 'teacher').length;
  const advisorCount = users.filter(u => u.role === 'advisor').length;
  const highRisk = students.filter(s => s.riskLevel === 'high').length;
  const medRisk = students.filter(s => s.riskLevel === 'medium').length;

  return (
    <div>
      <PageHeader title="Overview" description="System status · Fall 2025" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-7">
        <div>
          <Divider label="Users" />
          <StatRow label="Students" value={studentCount} />
          <StatRow label="Teachers" value={teacherCount} />
          <StatRow label="Academic Advisors" value={advisorCount} />
          <StatRow label="Administrators" value={1} />
          <StatRow label="Active accounts" value={users.filter(u => u.active).length} sub={`of ${users.length}`} />
        </div>
        <div>
          <Divider label="Academic" />
          <StatRow label="Courses in catalog" value={courses.length} />
          <StatRow label="Active offerings" value={offerings.length} sub="Fall 2025" />
          <StatRow label="Total enrollments" value={enrollments.length} />
          <StatRow label="Students at HIGH risk" value={highRisk} />
          <StatRow label="Students at MEDIUM risk" value={medRisk} />
        </div>
      </div>
    </div>
  );
}

// ---- User Management ----
export function UserManagement({ onCreateUser }: { onCreateUser: () => void }) {
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const filtered = roleFilter === 'all' ? users : users.filter(u => u.role === roleFilter);

  const roleBadgeClass: Record<Role, string> = {
    student: 'border-accent text-accent bg-accent/10',
    teacher: 'border-risk-medium text-risk-medium bg-risk-medium/10',
    advisor: 'border-risk-low text-risk-low bg-risk-low/10',
    admin: 'border-border text-fg-muted bg-surface-muted',
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        description={`${users.length} accounts`}
        actions={<Btn variant="primary" size="sm" onClick={onCreateUser}>+ Create User</Btn>}
      />

      <div className="flex gap-1.5 mb-4">
        {(['all', 'student', 'teacher', 'advisor', 'admin'] as const).map(f => (
          <button
            key={f}
            onClick={() => setRoleFilter(f)}
            className={cn(
              'px-2.5 py-1 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
              roleFilter === f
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
          title="You don't have any users registered"
          description="Click '+ Create User' to add a new user account."
        />
      ) : (
        <Table headers={['Name', 'Username', 'Email', 'Role', 'Status', 'Actions']}>
          {filtered.map(user => (
            <TR key={user.id}>
              <TD><span className="font-medium text-fg">{user.name}</span></TD>
              <TD mono>{user.username}</TD>
              <TD muted>{user.email}</TD>
              <TD>
                <span className={cn('text-[11px] font-medium px-1.5 py-0.5 rounded-[2px] border', roleBadgeClass[user.role])}>
                  {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                </span>
              </TD>
              <TD>
                <span className={cn('text-xs font-medium', user.active ? 'text-risk-low' : 'text-fg-subtle')}>
                  {user.active ? 'Active' : 'Inactive'}
                </span>
              </TD>
              <TD>
                <div className="flex gap-1.5">
                  <Btn variant="ghost" size="sm">Edit</Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    className={user.active ? 'text-risk-high hover:bg-risk-high/10' : 'text-risk-low hover:bg-risk-low/10'}
                  >
                    {user.active ? 'Deactivate' : 'Activate'}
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

// ---- Create / Edit User ----
export function CreateUser({ onBack }: { onBack: () => void }) {
  const [form, setForm] = useState({
    fullName: '', username: '', email: '', role: 'student', password: '', confirmPassword: '',
  });

  function set(key: string, val: string) {
    setForm(f => ({ ...f, [key]: val }));
  }

  return (
    <div>
      <PageHeader
        title="Create User Account"
        description="Internal account provisioning — staff only"
        actions={<Btn variant="secondary" size="sm" onClick={onBack}>← Back to Users</Btn>}
      />

      <div className="max-w-[560px]">
        <div className="flex flex-col gap-4 p-5 border border-border rounded-[3px] bg-surface">
          <Divider label="Identity" />
          <Input label="Full Name" value={form.fullName} onChange={v => set('fullName', v)} placeholder="First Last" required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Username" value={form.username} onChange={v => set('username', v)} placeholder="f.lastname" required />
            <Input label="Email Address" type="email" value={form.email} onChange={v => set('email', v)} placeholder="user@univ.edu" required />
          </div>

          <Divider label="Role & Access" />
          <Select
            label="Role"
            value={form.role}
            onChange={v => set('role', v)}
            required
            options={[
              { value: 'student', label: 'Student' },
              { value: 'teacher', label: 'Teacher' },
              { value: 'advisor', label: 'Academic Advisor' },
              { value: 'admin', label: 'Administrator' },
            ]}
          />

          <Divider label="Initial Password" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Password" type="password" value={form.password} onChange={v => set('password', v)} required />
            <Input label="Confirm Password" type="password" value={form.confirmPassword} onChange={v => set('confirmPassword', v)} required />
          </div>
          <p className="text-xs text-fg-muted">
            The user will be prompted to change this password on first login.
          </p>

          <div className="flex gap-2 mt-1">
            <Btn variant="primary">Create Account</Btn>
            <Btn variant="secondary" onClick={onBack}>Cancel</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Course Catalog ----
export function CourseCatalog() {
  const [showForm, setShowForm] = useState(false);

  return (
    <div>
      <PageHeader
        title="Course Catalog"
        description={`${courses.length} courses`}
        actions={<Btn variant="primary" size="sm" onClick={() => setShowForm(s => !s)}>
          {showForm ? 'Cancel' : '+ Add Course'}
        </Btn>}
      />

      {showForm && (
        <div className="border border-border rounded-[3px] p-5 mb-5 bg-surface">
          <div className="text-[13px] font-medium mb-3.5 text-fg">New Course</div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
            <Input label="Course Code" placeholder="CS 310" />
            <Input label="Course Name" placeholder="Data Structures & Algorithms" />
            <Input label="Credits" type="number" placeholder="3" />
            <Input label="Department" placeholder="Computer Science" />
          </div>
          <div className="flex gap-2">
            <Btn variant="primary" size="sm">Save</Btn>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Btn>
          </div>
        </div>
      )}

      {courses.length === 0 ? (
        <EmptyState
          title="You don't have any courses in the catalog"
          description="Click '+ Add Course' to create your first course."
        />
      ) : (
        <Table headers={['Code', 'Name', 'Department', 'Credits', 'Actions']}>
          {courses.map(c => (
            <TR key={c.id}>
              <TD mono>{c.code}</TD>
              <TD><span className="font-medium text-fg">{c.name}</span></TD>
              <TD muted>{c.department}</TD>
              <TD muted right>{c.credits}</TD>
              <TD>
                <div className="flex gap-1.5">
                  <Btn variant="ghost" size="sm">Edit</Btn>
                  <Btn variant="ghost" size="sm" className="text-risk-high hover:bg-risk-high/10">Remove</Btn>
                </div>
              </TD>
            </TR>
          ))}
        </Table>
      )}
    </div>
  );
}

// ---- Course Offerings ----
export function CourseOfferings() {
  const [showForm, setShowForm] = useState(false);

  return (
    <div>
      <PageHeader
        title="Course Offerings"
        description="Scheduled offerings by term"
        actions={<Btn variant="primary" size="sm" onClick={() => setShowForm(s => !s)}>
          {showForm ? 'Cancel' : '+ New Offering'}
        </Btn>}
      />

      {showForm && (
        <div className="border border-border rounded-[3px] p-5 mb-5 bg-surface">
          <div className="text-[13px] font-medium mb-3.5 text-fg">New Offering</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <Select label="Course" options={courses.map(c => ({ value: c.id, label: c.code }))} />
            <Select label="Instructor" options={[
              { value: 't1', label: 'Dr. Sandra Reyes' },
              { value: 't2', label: 'Prof. James Whitfield' },
              { value: 't3', label: 'Dr. Amara Diallo' },
            ]} />
            <Select label="Term" options={[
              { value: 'fall2025', label: 'Fall 2025' },
              { value: 'spring2026', label: 'Spring 2026' },
            ]} />
            <Input label="Section" placeholder="A" />
          </div>
          <div className="flex gap-2">
            <Btn variant="primary" size="sm">Create Offering</Btn>
            <Btn variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Btn>
          </div>
        </div>
      )}

      {offerings.length === 0 ? (
        <EmptyState
          title="You don't have any course offerings"
          description="Click '+ New Offering' to schedule a course for a term."
        />
      ) : (
        <Table headers={['Course', 'Instructor', 'Term', 'Section', 'Enrolled', 'Actions']}>
          {offerings.map(off => {
            const course = courses.find(c => c.id === off.courseId);
            const teacherUser = users.find(u => u.id === off.teacherId);
            if (!course) return null;
            return (
              <TR key={off.id}>
                <TD>
                  <div className="font-medium text-fg">{course.code}</div>
                  <div className="text-xs text-fg-muted">{course.name}</div>
                </TD>
                <TD muted>{teacherUser?.name}</TD>
                <TD muted>{off.term}</TD>
                <TD muted>Section {off.section}</TD>
                <TD muted right>{off.enrollmentCount}</TD>
                <TD>
                  <div className="flex gap-1.5">
                    <Btn variant="ghost" size="sm">Enroll Students</Btn>
                    <Btn variant="ghost" size="sm">Edit</Btn>
                  </div>
                </TD>
              </TR>
            );
          })}
        </Table>
      )}
    </div>
  );
}

function NumInput({ label, value, onChange, min, max, suffix }: {
  label: string; value: number; onChange: (n: number) => void;
  min?: number; max?: number; suffix?: string;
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
          className="w-[72px] px-2 py-1 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent"
        />
        {suffix && <span className="text-xs text-fg-muted">{suffix}</span>}
      </div>
    </div>
  );
}

// ---- Risk Settings ----
export function RiskSettings() {
  const [attendanceWeight, setAttendanceWeight] = useState(40);
  const [scoreWeight, setScoreWeight] = useState(45);
  const [missedWeight, setMissedWeight] = useState(15);
  const [mediumThreshold, setMediumThreshold] = useState(30);
  const [highThreshold, setHighThreshold] = useState(60);
  const [attendanceWarn, setAttendanceWarn] = useState(75);
  const [attendanceCrit, setAttendanceCrit] = useState(65);
  const [scoreWarn, setScoreWarn] = useState(65);
  const [scoreCrit, setScoreCrit] = useState(55);

  const totalWeight = attendanceWeight + scoreWeight + missedWeight;

  return (
    <div>
      <PageHeader
        title="Risk Formula Settings"
        description="Configure the scoring formula and thresholds used to calculate student risk levels."
        actions={<Btn variant="primary" size="sm">Save Configuration</Btn>}
      />

      <div className="max-w-[640px]">
        <div className="border border-border rounded-[3px] bg-surface p-5 mb-5">
          <Divider label="Component Weights" />
          <p className="text-xs text-fg-muted mb-3.5">
            Weights must sum to 100. Current total:{' '}
            <strong className={totalWeight === 100 ? 'text-risk-low' : 'text-risk-high'}>
              {totalWeight}
            </strong>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <NumInput label="Attendance Rate weight" value={attendanceWeight} onChange={setAttendanceWeight} min={0} max={100} suffix="%" />
            <NumInput label="Current Score weight" value={scoreWeight} onChange={setScoreWeight} min={0} max={100} suffix="%" />
            <NumInput label="Missed Assignments weight" value={missedWeight} onChange={setMissedWeight} min={0} max={100} suffix="%" />
          </div>
        </div>

        <div className="border border-border rounded-[3px] bg-surface p-5 mb-5">
          <Divider label="Risk Level Thresholds" />
          <p className="text-xs text-fg-muted mb-3.5">
            A risk score ≥ High threshold triggers HIGH; ≥ Medium threshold triggers MEDIUM; below is LOW.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NumInput label="MEDIUM threshold (score ≥)" value={mediumThreshold} onChange={setMediumThreshold} min={0} max={100} />
            <NumInput label="HIGH threshold (score ≥)" value={highThreshold} onChange={setHighThreshold} min={0} max={100} />
          </div>
        </div>

        <div className="border border-border rounded-[3px] bg-surface p-5">
          <Divider label="Per-Component Cutoffs" />
          <p className="text-xs text-fg-muted mb-3.5">
            Individual thresholds used to compute component sub-scores.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NumInput label="Attendance warning (below %)" value={attendanceWarn} onChange={setAttendanceWarn} suffix="%" />
            <NumInput label="Attendance critical (below %)" value={attendanceCrit} onChange={setAttendanceCrit} suffix="%" />
            <NumInput label="Score warning (below %)" value={scoreWarn} onChange={setScoreWarn} suffix="%" />
            <NumInput label="Score critical (below %)" value={scoreCrit} onChange={setScoreCrit} suffix="%" />
          </div>

          <div className="mt-4 p-3 bg-surface-muted rounded-[2px] text-xs text-fg-muted leading-relaxed">
            <strong>Formula preview:</strong> Risk Score = (attendance_sub × {attendanceWeight}%) + (score_sub × {scoreWeight}%) + (missed_sub × {missedWeight}%).
            Each sub-score is 0–100 based on how far the value falls below its critical cutoff.
          </div>
        </div>
      </div>
    </div>
  );
}
