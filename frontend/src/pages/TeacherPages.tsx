import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, RiskIndicator, Tabs, Table, TR, TD, EmptyState, Btn } from '../components/ui';
import { teacherService } from '../service';
import type {
  Page,
  AssignmentType,
  TeacherOfferingSummary,
  TeacherOfferingDetail,
  TeacherGradebook,
  StudentPerformanceDetail,
} from '../types';
import { ChevronRight, Plus, X, Users, BookOpen, AlertTriangle } from 'lucide-react';
import { cn } from '../utils/cn';

// Convert backend risk indicator to design risk level
function toRiskLevel(indicator: string): 'low' | 'medium' | 'high' {
  const lower = indicator.toLowerCase();
  if (lower === 'high') return 'high';
  if (lower === 'medium') return 'medium';
  return 'low';
}

// Offering Selector Dropdown for multi-course switching
function OfferingSelector({
  offerings,
  selectedId,
  onSelect,
}: {
  offerings: TeacherOfferingSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (offerings.length <= 1) return null;

  return (
    <div className="flex items-center gap-2 mb-4 bg-surface-muted/50 p-2.5 rounded border border-border">
      <span className="text-xs font-medium text-fg-muted">Switch Offering:</span>
      <select
        value={selectedId || ''}
        onChange={e => onSelect(e.target.value)}
        className="px-2.5 py-1 text-xs border border-border rounded-[3px] bg-surface text-fg font-inherit outline-none focus:border-accent cursor-pointer"
      >
        {offerings.map(o => (
          <option key={o.id} value={o.id}>
            {o.courseCode} — {o.courseName} ({o.termName} · Section {o.section})
          </option>
        ))}
      </select>
    </div>
  );
}

// Create Assignment Modal
function CreateAssignmentModal({
  isOpen,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    type: AssignmentType;
    weight: number;
    maxScore: number;
    dueDate?: string;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<AssignmentType>('HOMEWORK');
  const [weight, setWeight] = useState(10);
  const [maxScore, setMaxScore] = useState(100);
  const [dueDate, setDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please enter an assignment title');
      return;
    }
    if (weight <= 0 || weight > 100) {
      toast.error('Weight must be between 1 and 100%');
      return;
    }
    if (maxScore <= 0) {
      toast.error('Max score must be greater than 0');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        title: title.trim(),
        type,
        weight,
        maxScore,
        dueDate: dueDate || undefined,
      });
      toast.success('Assignment created successfully');
      setTitle('');
      setType('HOMEWORK');
      setWeight(10);
      setMaxScore(100);
      setDueDate('');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create assignment';
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-lg shadow-lg w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <h2 className="text-sm font-semibold text-fg">Create Assignment</h2>
          <button
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-fg-muted mb-1">Assignment Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="e.g. Problem Set 3"
              className="w-full px-3 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Type</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as AssignmentType)}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
              >
                <option value="HOMEWORK">Homework</option>
                <option value="QUIZ">Quiz</option>
                <option value="MIDTERM">Midterm</option>
                <option value="FINAL">Final</option>
                <option value="PROJECT">Project</option>
                <option value="LAB">Lab</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={e => setDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Weight (%)</label>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={weight}
                onChange={e => setWeight(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg-muted mb-1">Max Score</label>
              <input
                type="number"
                min={1}
                required
                value={maxScore}
                onChange={e => setMaxScore(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 border border-border rounded-[3px] bg-surface text-fg text-xs font-inherit outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <Btn variant="secondary" size="sm" type="button" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Btn>
            <Btn variant="primary" size="sm" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Assignment'}
            </Btn>
          </div>
        </form>
      </div>
    </div>
  );
}

// Student Performance Detail Modal
function StudentPerformanceModal({
  isOpen,
  offeringId,
  studentId,
  onClose,
}: {
  isOpen: boolean;
  offeringId: string;
  studentId: string | null;
  onClose: () => void;
}) {
  if (!isOpen || !studentId) return null;

  return (
    <StudentPerformanceModalContent
      offeringId={offeringId}
      studentId={studentId}
      onClose={onClose}
    />
  );
}

function StudentPerformanceModalContent({
  offeringId,
  studentId,
  onClose,
}: {
  offeringId: string;
  studentId: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<StudentPerformanceDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    teacherService
      .getStudentPerformanceDetail(offeringId, studentId)
      .then(res => {
        if (!ignore) {
          setDetail(res);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!ignore) {
          toast.error(err instanceof Error ? err.message : 'Failed to load student details');
          setLoading(false);
          onClose();
        }
      });

    return () => {
      ignore = true;
    };
  }, [offeringId, studentId, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-lg shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-muted/30">
          <div>
            <h2 className="text-sm font-semibold text-fg">Student Academic Performance</h2>
            <p className="text-xs text-fg-muted mt-0.5">
              {detail ? `${detail.studentName} · ${detail.program} (Year ${detail.studyYear})` : 'Loading...'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-fg-muted hover:text-fg transition-colors p-1 rounded hover:bg-surface-muted"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {loading || !detail ? (
            <div className="py-12 text-center text-xs text-fg-muted">Loading student details...</div>
          ) : (
            <>
              {/* Summary KPIs */}
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-surface-muted/40 border border-border p-3 rounded">
                  <div className="text-[11px] font-medium text-fg-muted uppercase">Course Score</div>
                  <div className="text-lg font-semibold text-fg mt-1">
                    {detail.currentScore !== null ? `${detail.currentScore}%` : '—'}
                  </div>
                  <div className="text-[10px] text-fg-subtle">
                    Proj: {detail.projectedFinalScore !== null ? `${detail.projectedFinalScore}%` : '—'}
                  </div>
                </div>

                <div className="bg-surface-muted/40 border border-border p-3 rounded">
                  <div className="text-[11px] font-medium text-fg-muted uppercase">Absence Rate</div>
                  <div className="text-lg font-semibold text-fg mt-1">{detail.absenceRate}%</div>
                  <div className="text-[10px] text-fg-subtle">Course Attendance</div>
                </div>

                <div className="bg-surface-muted/40 border border-border p-3 rounded">
                  <div className="text-[11px] font-medium text-fg-muted uppercase">Course Risk</div>
                  <div className="mt-1.5">
                    <RiskIndicator level={toRiskLevel(detail.courseRiskIndicator)} />
                  </div>
                  <div className="text-[10px] text-fg-subtle mt-1">{detail.courseCode} status</div>
                </div>

                <div className="bg-surface-muted/40 border border-border p-3 rounded">
                  <div className="text-[11px] font-medium text-fg-muted uppercase">Cumulative GPA</div>
                  <div className="text-lg font-semibold text-fg mt-1">{detail.cumulativeGpa.toFixed(2)}</div>
                  <div className="text-[10px] text-fg-subtle">Overall Standing</div>
                </div>
              </div>

              {/* Assignment Grades Table */}
              <div>
                <h3 className="text-xs font-semibold text-fg uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <BookOpen size={13} className="text-fg-muted" /> Assignment Grades
                </h3>
                {detail.assignmentGrades.length === 0 ? (
                  <div className="text-xs text-fg-muted italic p-2 border border-border rounded">
                    No assignments created for this course yet.
                  </div>
                ) : (
                  <Table headers={['Assignment', 'Type', 'Weight', 'Score / Max', 'Score %']}>
                    {detail.assignmentGrades.map(a => {
                      const scorePct = a.score !== null ? ((a.score / a.maxScore) * 100).toFixed(1) : null;
                      return (
                        <TR key={a.assignmentId}>
                          <TD>
                            <span className="font-medium text-fg">{a.title}</span>
                          </TD>
                          <TD muted>{a.type}</TD>
                          <TD muted>{a.weight}%</TD>
                          <TD muted>
                            {a.score !== null ? `${a.score} / ${a.maxScore}` : 'Not graded'}
                          </TD>
                          <TD>
                            {scorePct !== null ? (
                              <span
                                className={cn(
                                  'font-medium',
                                  Number(scorePct) >= 70
                                    ? 'text-risk-low'
                                    : Number(scorePct) >= 50
                                    ? 'text-risk-medium'
                                    : 'text-risk-high'
                                )}
                              >
                                {scorePct}%
                              </span>
                            ) : (
                              <span className="text-fg-subtle">—</span>
                            )}
                          </TD>
                        </TR>
                      );
                    })}
                  </Table>
                )}
              </div>

              {/* Attendance Log Table */}
              <div>
                <h3 className="text-xs font-semibold text-fg uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Users size={13} className="text-fg-muted" /> Attendance History
                </h3>
                {detail.attendanceHistory.length === 0 ? (
                  <div className="text-xs text-fg-muted italic p-2 border border-border rounded">
                    No sessions recorded yet.
                  </div>
                ) : (
                  <Table headers={['Date', 'Topic', 'Status']}>
                    {detail.attendanceHistory.map((s, idx) => (
                      <TR key={idx}>
                        <TD>{s.sessionDate}</TD>
                        <TD muted>{s.topic || 'Regular Lecture'}</TD>
                        <TD>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-[11px] font-medium uppercase tracking-wider',
                              s.status.toLowerCase() === 'present' && 'bg-risk-low/10 text-risk-low border border-risk-low/30',
                              s.status.toLowerCase() === 'absent' && 'bg-risk-high/10 text-risk-high border border-risk-high/30',
                              (s.status.toLowerCase() === 'late' || s.status.toLowerCase() === 'excused') &&
                                'bg-risk-medium/10 text-risk-medium border border-risk-medium/30'
                            )}
                          >
                            {s.status}
                          </span>
                        </TD>
                      </TR>
                    ))}
                  </Table>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end p-4 border-t border-border bg-surface-muted/20">
          <Btn variant="secondary" size="sm" onClick={onClose}>
            Close
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ---- Teacher Dashboard ----
export function TeacherDashboard({
  onNavigate,
  onSelectOffering,
}: {
  onNavigate: (p: Page) => void;
  onSelectOffering?: (id: string) => void;
}) {
  const [offerings, setOfferings] = useState<TeacherOfferingSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    teacherService
      .getOfferings()
      .then(res => setOfferings(res))
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to fetch offerings'))
      .finally(() => setLoading(false));
  }, []);

  const handleRowClick = (offeringId: string) => {
    if (onSelectOffering) {
      onSelectOffering(offeringId);
    }
    onNavigate('teacher-offering-detail');
  };

  return (
    <div>
      <PageHeader title="Teacher Dashboard" description="Smart Student Performance Monitoring System" />

      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
        My Course Offerings
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-fg-muted">Loading offerings...</div>
      ) : offerings.length === 0 ? (
        <EmptyState title="You don't have any offerings" description="You have not been assigned to any course offerings yet." />
      ) : (
        <Table headers={['Course', 'Term', 'Section', 'Enrolled', 'At Risk', '']}>
          {offerings.map(off => (
            <TR key={off.id} onClick={() => handleRowClick(off.id)}>
              <TD>
                <div className="font-medium text-fg">{off.courseCode}</div>
                <div className="text-xs text-fg-muted">{off.courseName}</div>
              </TD>
              <TD muted>{off.termName}</TD>
              <TD muted>Section {off.section}</TD>
              <TD muted right>{off.enrollmentCount}</TD>
              <TD>
                {off.highRiskCount > 0 ? (
                  <span className="text-risk-high font-medium text-xs flex items-center gap-1">
                    <AlertTriangle size={12} /> {off.highRiskCount} high risk
                  </span>
                ) : off.mediumRiskCount > 0 ? (
                  <span className="text-risk-medium text-xs font-medium">{off.mediumRiskCount} medium</span>
                ) : (
                  <span className="text-risk-low text-xs">All clear</span>
                )}
              </TD>
              <TD>
                <ChevronRight size={13} className="text-fg-subtle" />
              </TD>
            </TR>
          ))}
        </Table>
      )}

      <div className="mt-8">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          Quick Actions
        </div>
        <div className="flex gap-2">
          <Btn variant="secondary" onClick={() => onNavigate('teacher-attendance')}>
            Mark Attendance
          </Btn>
          <Btn variant="secondary" onClick={() => onNavigate('teacher-gradebook')}>
            Open Gradebook
          </Btn>
          <Btn variant="secondary" onClick={() => onNavigate('teacher-risk-view')}>
            View Risk Report
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ---- Offering Detail ----
export function OfferingDetail({
  offeringId,
  onNavigate,
  onSelectOffering,
}: {
  offeringId?: string | null;
  onNavigate: (p: Page) => void;
  onSelectOffering?: (id: string) => void;
}) {
  const [tab, setTab] = useState('Roster');
  const [offerings, setOfferings] = useState<TeacherOfferingSummary[]>([]);
  const [detail, setDetail] = useState<TeacherOfferingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const activeOfferingId = offeringId || (offerings[0]?.id ?? null);

  const loadDetail = useCallback((id: string) => {
    setLoading(true);
    teacherService
      .getOfferingDetail(id)
      .then(res => setDetail(res))
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load offering details'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    teacherService
      .getOfferings()
      .then(res => {
        setOfferings(res);
        const targetId = activeOfferingId || res[0]?.id;
        if (targetId) {
          loadDetail(targetId);
        } else {
          setLoading(false);
        }
      })
      .catch(err => {
        toast.error(err instanceof Error ? err.message : 'Failed to load offerings');
        setLoading(false);
      });
  }, [activeOfferingId, loadDetail]);

  const handleSelectOffering = (id: string) => {
    if (onSelectOffering) onSelectOffering(id);
    loadDetail(id);
  };

  const handleCreateAssignment = async (data: {
    title: string;
    type: AssignmentType;
    weight: number;
    maxScore: number;
    dueDate?: string;
  }) => {
    if (!activeOfferingId) return;
    await teacherService.createAssignment(activeOfferingId, data);
    loadDetail(activeOfferingId);
  };

  if (loading && !detail) {
    return <div className="py-12 text-center text-xs text-fg-muted">Loading offering detail...</div>;
  }

  if (!detail) {
    return offerings.length === 0 ? (
      <EmptyState title="You don't have any offerings" description="You have not been assigned to any course offerings yet." />
    ) : (
      <EmptyState title="Offering not found" description="Select a course offering from the dashboard." />
    );
  }

  return (
    <div>
      <OfferingSelector offerings={offerings} selectedId={detail.id} onSelect={handleSelectOffering} />

      <PageHeader
        title={`${detail.courseCode} — ${detail.courseName}`}
        description={`${detail.termName} · Section ${detail.section} · ${detail.enrollmentCount} enrolled`}
        actions={
          <>
            <Btn variant="secondary" size="sm" onClick={() => onNavigate('teacher-gradebook')}>
              Gradebook
            </Btn>
            <Btn variant="secondary" size="sm" onClick={() => onNavigate('teacher-attendance')}>
              Mark Attendance
            </Btn>
          </>
        }
      />

      <Tabs tabs={['Roster', 'Assignments', 'Attendance']} active={tab} onChange={setTab} />

      {tab === 'Roster' && (
        <div>
          <div className="text-xs text-fg-muted mb-2">
            Click on any student row to view complete academic and attendance records.
          </div>
          {detail.roster.length === 0 ? (
            <EmptyState
              title="You don't have any students enrolled"
              description="No students have been enrolled in this course offering yet."
            />
          ) : (
            <Table headers={['Student', 'Current Score', 'Attendance', 'Risk Indicator', 'Actions']}>
              {detail.roster.map(enr => (
                <TR key={enr.enrollmentId} riskLevel={toRiskLevel(enr.riskIndicator)}>
                  <TD>
                    <div className="font-medium text-fg">{enr.studentName}</div>
                    <div className="text-xs text-fg-muted">{enr.studentEmail}</div>
                  </TD>
                  <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
                  <TD>{(100 - enr.absenceRate).toFixed(1)}%</TD>
                  <TD>
                    <RiskIndicator level={toRiskLevel(enr.riskIndicator)} />
                  </TD>
                  <TD>
                    <Btn
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedStudentId(enr.studentId)}
                    >
                      View Details
                    </Btn>
                  </TD>
                </TR>
              ))}
            </Table>
          )}
        </div>
      )}

      {tab === 'Assignments' && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-fg-muted font-medium">Course Assignments</span>
            <Btn variant="primary" size="sm" onClick={() => setIsCreateModalOpen(true)}>
              <Plus size={13} className="mr-1 inline" /> Create Assignment
            </Btn>
          </div>

          {detail.assignments.length === 0 ? (
            <EmptyState
              title="You don't have any assignments"
              description="Click 'Create Assignment' to add problem sets, quizzes, exams, or projects."
            />
          ) : (
            <Table headers={['Assignment', 'Type', 'Weight', 'Max Score', 'Due Date']}>
              {detail.assignments.map(a => (
                <TR key={a.id}>
                  <TD>
                    <span className="font-medium text-fg">{a.title}</span>
                  </TD>
                  <TD muted>{a.type}</TD>
                  <TD muted>{a.weight}%</TD>
                  <TD muted right>{a.maxScore}</TD>
                  <TD muted>{a.dueDate || 'No due date'}</TD>
                </TR>
              ))}
            </Table>
          )}
        </div>
      )}

      {tab === 'Attendance' && (
        <div>
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs text-fg-muted font-medium">Recorded Sessions</span>
            <Btn variant="secondary" size="sm" onClick={() => onNavigate('teacher-attendance')}>
              Mark New Session
            </Btn>
          </div>

          {detail.sessions.length === 0 ? (
            <EmptyState
              title="You don't have any sessions recorded yet"
              description="Use the Attendance Marking tool to record session attendance."
            />
          ) : (
            <Table headers={['Date', 'Topic', 'Present', 'Absent', 'Late', 'Excused']}>
              {detail.sessions.map(s => (
                <TR key={s.id}>
                  <TD>
                    <span className="font-medium text-fg">{s.sessionDate}</span>
                  </TD>
                  <TD muted>{s.topic || 'Regular Lecture'}</TD>
                  <TD>
                    <span className="text-risk-low font-medium">{s.presentCount}</span>
                  </TD>
                  <TD>
                    <span className={cn(s.absentCount > 0 ? 'text-risk-high font-medium' : 'text-fg-muted')}>
                      {s.absentCount}
                    </span>
                  </TD>
                  <TD muted>{s.lateCount}</TD>
                  <TD muted>{s.excusedCount}</TD>
                </TR>
              ))}
            </Table>
          )}
        </div>
      )}

      <CreateAssignmentModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateAssignment}
      />

      <StudentPerformanceModal
        isOpen={selectedStudentId !== null}
        offeringId={detail.id}
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}

// ---- Gradebook ----
export function Gradebook({
  offeringId,
  onSelectOffering,
}: {
  offeringId?: string | null;
  onSelectOffering?: (id: string) => void;
}) {
  const [offerings, setOfferings] = useState<TeacherOfferingSummary[]>([]);
  const [gradebook, setGradebook] = useState<TeacherGradebook | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editedScores, setEditedScores] = useState<Record<string, Record<string, number | null>>>({});

  const activeOfferingId = offeringId || (offerings[0]?.id ?? null);

  const loadGradebook = useCallback((id: string) => {
    setLoading(true);
    teacherService
      .getGradebook(id)
      .then(res => {
        setGradebook(res);
        const initial: Record<string, Record<string, number | null>> = {};
        for (const row of res.rows) {
          initial[row.enrollmentId] = { ...row.grades };
        }
        setEditedScores(initial);
      })
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load gradebook'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    teacherService
      .getOfferings()
      .then(res => {
        setOfferings(res);
        const targetId = activeOfferingId || res[0]?.id;
        if (targetId) {
          loadGradebook(targetId);
        } else {
          setLoading(false);
        }
      })
      .catch(err => {
        toast.error(err instanceof Error ? err.message : 'Failed to load offerings');
        setLoading(false);
      });
  }, [activeOfferingId, loadGradebook]);

  const handleSelectOffering = (id: string) => {
    if (onSelectOffering) onSelectOffering(id);
    loadGradebook(id);
  };

  const handleScoreChange = (enrollmentId: string, assignmentId: string, val: string) => {
    const parsed = val.trim() === '' ? null : Number(val);
    setEditedScores(prev => ({
      ...prev,
      [enrollmentId]: {
        ...(prev[enrollmentId] || {}),
        [assignmentId]: parsed,
      },
    }));
  };

  const handleSaveChanges = async () => {
    if (!gradebook) return;
    setSaving(true);
    try {
      const gradesToSubmit: { enrollmentId: string; assignmentId: string; score: number | null }[] = [];
      for (const [enrollmentId, assignMap] of Object.entries(editedScores)) {
        for (const [assignmentId, score] of Object.entries(assignMap)) {
          gradesToSubmit.push({ enrollmentId, assignmentId, score });
        }
      }

      await teacherService.submitGrades(gradebook.offeringId, { grades: gradesToSubmit });
      toast.success('Grades saved and metrics recalculated successfully!');
      loadGradebook(gradebook.offeringId);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save grades');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !gradebook) {
    return <div className="py-12 text-center text-xs text-fg-muted">Loading gradebook...</div>;
  }

  if (!gradebook) {
    return offerings.length === 0 ? (
      <EmptyState title="You don't have any offerings" description="You have not been assigned to any course offerings yet." />
    ) : (
      <EmptyState title="Gradebook not available" description="Select an offering to view the gradebook." />
    );
  }

  return (
    <div>
      <OfferingSelector offerings={offerings} selectedId={gradebook.offeringId} onSelect={handleSelectOffering} />

      <PageHeader
        title="Gradebook"
        description={`${gradebook.courseCode} — ${gradebook.courseName} · ${gradebook.termName} · Section ${gradebook.section}`}
        actions={
          <Btn variant="primary" size="sm" onClick={handleSaveChanges} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Btn>
        }
      />

      {gradebook.assignments.length === 0 ? (
        <EmptyState
          title="You don't have any assignments to grade"
          description="Create assignments in Offering Detail first, then enter grades here."
        />
      ) : gradebook.rows.length === 0 ? (
        <EmptyState
          title="You don't have any enrolled students"
          description="No students are enrolled in this offering to grade."
        />
      ) : (
        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full border-collapse min-w-[700px]">
            <thead>
              <tr>
                <th className="px-3 py-2 text-left text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface sticky left-0 min-w-[180px]">
                  Student
                </th>
                {gradebook.assignments.map(a => (
                  <th
                    key={a.id}
                    className="px-3 py-2 text-center text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface min-w-[110px]"
                  >
                    <div>{a.title}</div>
                    <div className="font-normal normal-case tracking-normal mt-0.5 text-fg-muted">
                      {a.weight}% · /{a.maxScore}
                    </div>
                  </th>
                ))}
                <th className="px-3 py-2 text-right text-[11px] font-semibold text-fg-muted uppercase tracking-wider border-b border-border bg-surface min-w-[80px]">
                  Current
                </th>
              </tr>
            </thead>
            <tbody>
              {gradebook.rows.map(row => {
                const rowScores = editedScores[row.enrollmentId] || {};
                return (
                  <tr
                    key={row.enrollmentId}
                    className="border-b border-border hover:bg-row-hover transition-colors"
                  >
                    <td className="px-3 py-2 sticky left-0 bg-surface font-medium text-[13px] text-fg">
                      <div>{row.studentName}</div>
                      <div className="text-[11px] text-fg-muted font-normal">{row.studentEmail}</div>
                    </td>
                    {gradebook.assignments.map(a => {
                      const scoreVal = rowScores[a.id];
                      return (
                        <td key={a.id} className="px-3 py-2 text-center">
                          <input
                            type="number"
                            value={scoreVal !== null && scoreVal !== undefined ? scoreVal : ''}
                            onChange={e => handleScoreChange(row.enrollmentId, a.id, e.target.value)}
                            min={0}
                            max={a.maxScore}
                            step="any"
                            placeholder="—"
                            className="w-16 text-center border border-border rounded-[2px] bg-surface text-fg px-1.5 py-0.5 text-xs font-inherit outline-none focus:border-accent"
                          />
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-right font-medium text-fg">
                      {row.currentScore !== null ? `${row.currentScore}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---- Attendance Marking ----
export function AttendanceMarking({
  offeringId,
  onSelectOffering,
}: {
  offeringId?: string | null;
  onSelectOffering?: (id: string) => void;
}) {
  const [offerings, setOfferings] = useState<TeacherOfferingSummary[]>([]);
  const [detail, setDetail] = useState<TeacherOfferingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [topic, setTopic] = useState('');
  const [statuses, setStatuses] = useState<Record<string, 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE'>>({});

  const activeOfferingId = offeringId || (offerings[0]?.id ?? null);

  const loadOffering = useCallback((id: string) => {
    setLoading(true);
    teacherService
      .getOfferingDetail(id)
      .then(res => {
        setDetail(res);
        const initial: Record<string, 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE'> = {};
        for (const st of res.roster) {
          initial[st.enrollmentId] = 'PRESENT';
        }
        setStatuses(initial);
      })
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load offering'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    teacherService
      .getOfferings()
      .then(res => {
        setOfferings(res);
        const targetId = activeOfferingId || res[0]?.id;
        if (targetId) {
          loadOffering(targetId);
        } else {
          setLoading(false);
        }
      })
      .catch(err => {
        toast.error(err instanceof Error ? err.message : 'Failed to load offerings');
        setLoading(false);
      });
  }, [activeOfferingId, loadOffering]);

  const handleSelectOffering = (id: string) => {
    if (onSelectOffering) onSelectOffering(id);
    loadOffering(id);
  };

  const statusOptions: ('PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE')[] = ['PRESENT', 'ABSENT', 'EXCUSED', 'LATE'];

  const markAll = (s: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE') => {
    if (!detail) return;
    setStatuses(Object.fromEntries(detail.roster.map(r => [r.enrollmentId, s])));
  };

  const getStatusButtonClass = (isActive: boolean, status: string) => {
    if (!isActive) {
      return 'border-border text-fg-muted font-normal hover:bg-surface-muted';
    }
    switch (status.toUpperCase()) {
      case 'PRESENT':
        return 'border-risk-low text-risk-low font-semibold bg-risk-low/10';
      case 'ABSENT':
        return 'border-risk-high text-risk-high font-semibold bg-risk-high/10';
      case 'EXCUSED':
      case 'LATE':
        return 'border-risk-medium text-risk-medium font-semibold bg-risk-medium/10';
      default:
        return 'border-border text-fg';
    }
  };

  const handleSaveSession = async () => {
    if (!detail) return;
    setSaving(true);
    try {
      const records = Object.entries(statuses).map(([enrollmentId, status]) => ({
        enrollmentId,
        status,
      }));

      await teacherService.markAttendance(detail.id, {
        sessionDate: date,
        topic: topic.trim() || undefined,
        records,
      });

      toast.success('Session attendance saved successfully!');
      loadOffering(detail.id);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !detail) {
    return <div className="py-12 text-center text-xs text-fg-muted">Loading attendance roster...</div>;
  }

  if (!detail) {
    return offerings.length === 0 ? (
      <EmptyState title="You don't have any offerings" description="You have not been assigned to any course offerings yet." />
    ) : (
      <EmptyState title="Offering not found" description="Select an offering to mark attendance." />
    );
  }

  return (
    <div>
      <OfferingSelector offerings={offerings} selectedId={detail.id} onSelect={handleSelectOffering} />

      <PageHeader
        title="Mark Attendance"
        description={`${detail.courseCode} — ${detail.courseName} · Section ${detail.section}`}
        actions={
          <Btn variant="primary" onClick={handleSaveSession} disabled={saving || detail.roster.length === 0}>
            {saving ? 'Saving...' : 'Save Session'}
          </Btn>
        }
      />

      <div className="flex flex-wrap items-center gap-4 mb-5 bg-surface-muted/30 p-3 rounded border border-border">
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
          <label className="text-xs font-medium text-fg-muted block mb-1">Session Topic (Optional)</label>
          <input
            type="text"
            value={topic}
            placeholder="e.g. Chapter 4: Partial Derivatives"
            onChange={e => setTopic(e.target.value)}
            className="px-2.5 py-1 border border-border rounded-[3px] bg-surface text-fg text-[13px] font-inherit outline-none focus:border-accent min-w-[240px]"
          />
        </div>

        <div>
          <div className="text-xs font-medium text-fg-muted mb-1">Mark All</div>
          <div className="flex gap-1.5">
            {statusOptions.map(s => (
              <Btn key={s} variant="secondary" size="sm" onClick={() => markAll(s)} disabled={detail.roster.length === 0}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </Btn>
            ))}
          </div>
        </div>
      </div>

      {detail.roster.length === 0 ? (
        <EmptyState
          title="You don't have any students enrolled"
          description="No students are enrolled in this offering to mark attendance."
        />
      ) : (
        <Table headers={['Student', 'Status']}>
          {detail.roster.map(enr => {
            const current = statuses[enr.enrollmentId] || 'PRESENT';
            return (
              <TR key={enr.enrollmentId}>
                <TD>
                  <div className="font-medium text-fg">{enr.studentName}</div>
                  <div className="text-xs text-fg-muted">{enr.studentEmail}</div>
                </TD>
                <TD>
                  <div className="flex gap-1.5">
                    {statusOptions.map(s => {
                      const isActive = current === s;
                      return (
                        <button
                          key={s}
                          onClick={() => setStatuses(prev => ({ ...prev, [enr.enrollmentId]: s }))}
                          className={cn(
                            'px-2.5 py-0.5 border rounded-[2px] cursor-pointer text-xs font-inherit transition-colors',
                            getStatusButtonClass(isActive, s)
                          )}
                        >
                          {s.charAt(0) + s.slice(1).toLowerCase()}
                        </button>
                      );
                    })}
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

// ---- Risk-sorted class view ----
export function TeacherRiskView({
  offeringId,
  onSelectOffering,
}: {
  offeringId?: string | null;
  onSelectOffering?: (id: string) => void;
}) {
  const [offerings, setOfferings] = useState<TeacherOfferingSummary[]>([]);
  const [detail, setDetail] = useState<TeacherOfferingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const activeOfferingId = offeringId || (offerings[0]?.id ?? null);

  const loadOffering = useCallback((id: string) => {
    setLoading(true);
    teacherService
      .getOfferingDetail(id)
      .then(res => setDetail(res))
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load risk view'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    teacherService
      .getOfferings()
      .then(res => {
        setOfferings(res);
        const targetId = activeOfferingId || res[0]?.id;
        if (targetId) {
          loadOffering(targetId);
        } else {
          setLoading(false);
        }
      })
      .catch(err => {
        toast.error(err instanceof Error ? err.message : 'Failed to load offerings');
        setLoading(false);
      });
  }, [activeOfferingId, loadOffering]);

  const handleSelectOffering = (id: string) => {
    if (onSelectOffering) onSelectOffering(id);
    loadOffering(id);
  };

  if (loading && !detail) {
    return <div className="py-12 text-center text-xs text-fg-muted">Loading risk report...</div>;
  }

  if (!detail) {
    return offerings.length === 0 ? (
      <EmptyState title="You don't have any offerings" description="You have not been assigned to any course offerings yet." />
    ) : (
      <EmptyState title="Offering not found" description="Select an offering to view risk report." />
    );
  }

  const sortedRoster = [...detail.roster].sort((a, b) => {
    const order: Record<string, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    return (order[a.riskIndicator] ?? 2) - (order[b.riskIndicator] ?? 2);
  });

  return (
    <div>
      <OfferingSelector offerings={offerings} selectedId={detail.id} onSelect={handleSelectOffering} />

      <PageHeader
        title="Course Risk Report"
        description={`${detail.courseCode} — ${detail.courseName} · sorted by risk indicator`}
      />

      {sortedRoster.length === 0 ? (
        <EmptyState
          title="You don't have any students enrolled"
          description="No student risk data is available for this course offering."
        />
      ) : (
        <Table headers={['Student', 'Current Score', 'Absence Rate', 'Risk Indicator', 'Actions']}>
          {sortedRoster.map(enr => (
            <TR key={enr.enrollmentId} riskLevel={toRiskLevel(enr.riskIndicator)}>
              <TD>
                <div className="font-medium text-fg">{enr.studentName}</div>
                <div className="text-xs text-fg-muted">{enr.studentEmail}</div>
              </TD>
              <TD>{enr.currentScore !== null ? `${enr.currentScore}%` : '—'}</TD>
              <TD>{enr.absenceRate}%</TD>
              <TD>
                <RiskIndicator level={toRiskLevel(enr.riskIndicator)} />
              </TD>
              <TD>
                <Btn
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedStudentId(enr.studentId)}
                >
                  View Details
                </Btn>
              </TD>
            </TR>
          ))}
        </Table>
      )}

      <StudentPerformanceModal
        isOpen={selectedStudentId !== null}
        offeringId={detail.id}
        studentId={selectedStudentId}
        onClose={() => setSelectedStudentId(null)}
      />
    </div>
  );
}
