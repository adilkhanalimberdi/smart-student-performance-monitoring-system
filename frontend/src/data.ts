import type { User, Course, Offering, Student, Assignment, Grade, Enrollment, Intervention, Alert, TranscriptEntry, AttendanceRecord } from './types';

export const users: User[] = [
  { id: 'u1', name: 'Mara Osei', email: 'mara.osei@univ.edu', role: 'student', username: 'mosei', active: true },
  { id: 'u2', name: 'Devon Callahan', email: 'devon.callahan@univ.edu', role: 'student', username: 'dcallahan', active: true },
  { id: 'u3', name: 'Priya Nambiar', email: 'priya.nambiar@univ.edu', role: 'student', username: 'pnambiar', active: true },
  { id: 'u4', name: 'Tobias Ferreira', email: 'tobias.ferreira@univ.edu', role: 'student', username: 'tferreira', active: true },
  { id: 'u5', name: 'Aiko Watanabe', email: 'aiko.watanabe@univ.edu', role: 'student', username: 'awatanabe', active: true },
  { id: 'u6', name: 'Liam Oduya', email: 'liam.oduya@univ.edu', role: 'student', username: 'loduya', active: false },
  { id: 't1', name: 'Dr. Sandra Reyes', email: 's.reyes@univ.edu', role: 'teacher', username: 'sreyes', active: true },
  { id: 't2', name: 'Prof. James Whitfield', email: 'j.whitfield@univ.edu', role: 'teacher', username: 'jwhitfield', active: true },
  { id: 't3', name: 'Dr. Amara Diallo', email: 'a.diallo@univ.edu', role: 'teacher', username: 'adiallo', active: true },
  { id: 'a1', name: 'Carlos Vega', email: 'c.vega@univ.edu', role: 'advisor', username: 'cvega', active: true },
  { id: 'a2', name: 'Helen Park', email: 'h.park@univ.edu', role: 'advisor', username: 'hpark', active: true },
  { id: 'ad1', name: 'Rita Mensah', email: 'r.mensah@univ.edu', role: 'admin', username: 'rmensah', active: true },
];

export const courses: Course[] = [
  { id: 'c1', code: 'MATH 201', name: 'Calculus II', credits: 4, department: 'Mathematics' },
  { id: 'c2', code: 'CS 310', name: 'Data Structures & Algorithms', credits: 3, department: 'Computer Science' },
  { id: 'c3', code: 'ENG 205', name: 'Technical Writing', credits: 3, department: 'English' },
  { id: 'c4', code: 'PHYS 101', name: 'Introduction to Physics', credits: 4, department: 'Physics' },
  { id: 'c5', code: 'BIO 220', name: 'Cell Biology', credits: 3, department: 'Biology' },
  { id: 'c6', code: 'ECON 150', name: 'Principles of Microeconomics', credits: 3, department: 'Economics' },
];

export const offerings: Offering[] = [
  { id: 'o1', courseId: 'c1', teacherId: 't1', term: 'Fall 2025', section: 'A', enrollmentCount: 28 },
  { id: 'o2', courseId: 'c2', teacherId: 't2', term: 'Fall 2025', section: 'B', enrollmentCount: 24 },
  { id: 'o3', courseId: 'c3', teacherId: 't3', term: 'Fall 2025', section: 'A', enrollmentCount: 30 },
  { id: 'o4', courseId: 'c4', teacherId: 't1', term: 'Fall 2025', section: 'C', enrollmentCount: 32 },
  { id: 'o5', courseId: 'c5', teacherId: 't2', term: 'Spring 2025', section: 'A', enrollmentCount: 22 },
];

export const students: Student[] = [
  { id: 'u1', name: 'Mara Osei', email: 'mara.osei@univ.edu', gpa: 3.7, riskLevel: 'low', riskScore: 14, advisorId: 'a1' },
  { id: 'u2', name: 'Devon Callahan', email: 'devon.callahan@univ.edu', gpa: 2.1, riskLevel: 'high', riskScore: 78, advisorId: 'a1' },
  { id: 'u3', name: 'Priya Nambiar', email: 'priya.nambiar@univ.edu', gpa: 3.2, riskLevel: 'medium', riskScore: 42, advisorId: 'a1' },
  { id: 'u4', name: 'Tobias Ferreira', email: 'tobias.ferreira@univ.edu', gpa: 2.8, riskLevel: 'medium', riskScore: 51, advisorId: 'a2' },
  { id: 'u5', name: 'Aiko Watanabe', email: 'aiko.watanabe@univ.edu', gpa: 3.9, riskLevel: 'low', riskScore: 8, advisorId: 'a2' },
  { id: 'u6', name: 'Liam Oduya', email: 'liam.oduya@univ.edu', gpa: 1.8, riskLevel: 'high', riskScore: 88, advisorId: 'a1' },
];

export const assignments: Assignment[] = [
  { id: 'a1', offeringId: 'o1', name: 'Problem Set 1', weight: 10, maxScore: 100, dueDate: '2025-09-12' },
  { id: 'a2', offeringId: 'o1', name: 'Problem Set 2', weight: 10, maxScore: 100, dueDate: '2025-09-26' },
  { id: 'a3', offeringId: 'o1', name: 'Midterm Exam', weight: 30, maxScore: 100, dueDate: '2025-10-14' },
  { id: 'a4', offeringId: 'o1', name: 'Problem Set 3', weight: 10, maxScore: 100, dueDate: '2025-10-24' },
  { id: 'a5', offeringId: 'o1', name: 'Final Exam', weight: 40, maxScore: 100, dueDate: '2025-12-10' },
  { id: 'a6', offeringId: 'o2', name: 'Lab 1: Arrays & Sorting', weight: 15, maxScore: 100, dueDate: '2025-09-15' },
  { id: 'a7', offeringId: 'o2', name: 'Lab 2: Linked Lists', weight: 15, maxScore: 100, dueDate: '2025-09-29' },
  { id: 'a8', offeringId: 'o2', name: 'Midterm Project', weight: 30, maxScore: 100, dueDate: '2025-10-20' },
  { id: 'a9', offeringId: 'o2', name: 'Lab 3: Trees & Graphs', weight: 20, maxScore: 100, dueDate: '2025-11-10' },
  { id: 'a10', offeringId: 'o2', name: 'Final Project', weight: 20, maxScore: 100, dueDate: '2025-12-08' },
  { id: 'a11', offeringId: 'o3', name: 'Draft 1', weight: 20, maxScore: 100, dueDate: '2025-09-20' },
  { id: 'a12', offeringId: 'o3', name: 'Research Paper', weight: 40, maxScore: 100, dueDate: '2025-10-30' },
  { id: 'a13', offeringId: 'o3', name: 'Final Portfolio', weight: 40, maxScore: 100, dueDate: '2025-12-05' },
];

export const grades: Grade[] = [
  // Mara Osei (u1) - strong student
  { studentId: 'u1', assignmentId: 'a1', score: 94 },
  { studentId: 'u1', assignmentId: 'a2', score: 88 },
  { studentId: 'u1', assignmentId: 'a3', score: 91 },
  { studentId: 'u1', assignmentId: 'a4', score: 87 },
  { studentId: 'u1', assignmentId: 'a5', score: null },
  { studentId: 'u1', assignmentId: 'a6', score: 96 },
  { studentId: 'u1', assignmentId: 'a7', score: 90 },
  { studentId: 'u1', assignmentId: 'a8', score: 88 },
  { studentId: 'u1', assignmentId: 'a9', score: null },
  { studentId: 'u1', assignmentId: 'a10', score: null },
  // Devon Callahan (u2) - struggling
  { studentId: 'u2', assignmentId: 'a1', score: 58 },
  { studentId: 'u2', assignmentId: 'a2', score: 44 },
  { studentId: 'u2', assignmentId: 'a3', score: 51 },
  { studentId: 'u2', assignmentId: 'a4', score: null },
  { studentId: 'u2', assignmentId: 'a5', score: null },
  { studentId: 'u2', assignmentId: 'a6', score: 62 },
  { studentId: 'u2', assignmentId: 'a7', score: 55 },
  { studentId: 'u2', assignmentId: 'a8', score: 48 },
  { studentId: 'u2', assignmentId: 'a9', score: null },
  { studentId: 'u2', assignmentId: 'a10', score: null },
  // Priya Nambiar (u3) - medium
  { studentId: 'u3', assignmentId: 'a1', score: 78 },
  { studentId: 'u3', assignmentId: 'a2', score: 72 },
  { studentId: 'u3', assignmentId: 'a3', score: 74 },
  { studentId: 'u3', assignmentId: 'a4', score: 70 },
  { studentId: 'u3', assignmentId: 'a5', score: null },
  { studentId: 'u3', assignmentId: 'a6', score: 80 },
  { studentId: 'u3', assignmentId: 'a7', score: 76 },
  { studentId: 'u3', assignmentId: 'a8', score: null },
  { studentId: 'u3', assignmentId: 'a9', score: null },
  { studentId: 'u3', assignmentId: 'a10', score: null },
  // Tobias Ferreira (u4)
  { studentId: 'u4', assignmentId: 'a1', score: 70 },
  { studentId: 'u4', assignmentId: 'a2', score: 65 },
  { studentId: 'u4', assignmentId: 'a3', score: 68 },
  { studentId: 'u4', assignmentId: 'a4', score: null },
  { studentId: 'u4', assignmentId: 'a5', score: null },
  // Aiko Watanabe (u5) - top
  { studentId: 'u5', assignmentId: 'a1', score: 99 },
  { studentId: 'u5', assignmentId: 'a2', score: 97 },
  { studentId: 'u5', assignmentId: 'a3', score: 98 },
  { studentId: 'u5', assignmentId: 'a4', score: 95 },
  { studentId: 'u5', assignmentId: 'a5', score: null },
];

export const enrollments: Enrollment[] = [
  { studentId: 'u1', offeringId: 'o1', currentScore: 90, attendanceRate: 97, riskLevel: 'low' },
  { studentId: 'u1', offeringId: 'o2', currentScore: 91, attendanceRate: 95, riskLevel: 'low' },
  { studentId: 'u1', offeringId: 'o3', currentScore: 88, attendanceRate: 100, riskLevel: 'low' },
  { studentId: 'u2', offeringId: 'o1', currentScore: 52, attendanceRate: 61, riskLevel: 'high' },
  { studentId: 'u2', offeringId: 'o2', currentScore: 55, attendanceRate: 65, riskLevel: 'high' },
  { studentId: 'u3', offeringId: 'o1', currentScore: 74, attendanceRate: 84, riskLevel: 'medium' },
  { studentId: 'u3', offeringId: 'o2', currentScore: 78, attendanceRate: 88, riskLevel: 'medium' },
  { studentId: 'u4', offeringId: 'o1', currentScore: 67, attendanceRate: 79, riskLevel: 'medium' },
  { studentId: 'u5', offeringId: 'o1', currentScore: 97, attendanceRate: 100, riskLevel: 'low' },
  { studentId: 'u5', offeringId: 'o2', currentScore: 98, attendanceRate: 100, riskLevel: 'low' },
  { studentId: 'u6', offeringId: 'o1', currentScore: 41, attendanceRate: 48, riskLevel: 'high' },
];

export const attendanceRecords: AttendanceRecord[] = [
  // Mara in MATH 201 (o1)
  { id: 'ar1', studentId: 'u1', offeringId: 'o1', date: '2025-09-03', status: 'present' },
  { id: 'ar2', studentId: 'u1', offeringId: 'o1', date: '2025-09-05', status: 'present' },
  { id: 'ar3', studentId: 'u1', offeringId: 'o1', date: '2025-09-08', status: 'present' },
  { id: 'ar4', studentId: 'u1', offeringId: 'o1', date: '2025-09-10', status: 'late' },
  { id: 'ar5', studentId: 'u1', offeringId: 'o1', date: '2025-09-12', status: 'present' },
  { id: 'ar6', studentId: 'u1', offeringId: 'o1', date: '2025-09-15', status: 'present' },
  { id: 'ar7', studentId: 'u1', offeringId: 'o1', date: '2025-09-17', status: 'absent' },
  { id: 'ar8', studentId: 'u1', offeringId: 'o1', date: '2025-09-19', status: 'present' },
  // Devon in MATH 201
  { id: 'ar9', studentId: 'u2', offeringId: 'o1', date: '2025-09-03', status: 'absent' },
  { id: 'ar10', studentId: 'u2', offeringId: 'o1', date: '2025-09-05', status: 'present' },
  { id: 'ar11', studentId: 'u2', offeringId: 'o1', date: '2025-09-08', status: 'absent' },
  { id: 'ar12', studentId: 'u2', offeringId: 'o1', date: '2025-09-10', status: 'absent' },
  { id: 'ar13', studentId: 'u2', offeringId: 'o1', date: '2025-09-12', status: 'present' },
  { id: 'ar14', studentId: 'u2', offeringId: 'o1', date: '2025-09-15', status: 'absent' },
];

export const interventions: Intervention[] = [
  { id: 'i1', studentId: 'u2', advisorId: 'a1', date: '2025-10-01', type: 'Email', notes: 'Sent initial outreach regarding low attendance in MATH 201 and CS 310. No response received.', status: 'open' },
  { id: 'i2', studentId: 'u2', advisorId: 'a1', date: '2025-10-08', type: 'Meeting', notes: 'In-person meeting. Student reports personal difficulties affecting attendance. Referred to counseling services and discussed a recovery plan.', status: 'open' },
  { id: 'i3', studentId: 'u3', advisorId: 'a1', date: '2025-10-05', type: 'Email', notes: 'Checked in regarding midterm performance. Student is aware and has a study plan.', status: 'resolved' },
  { id: 'i4', studentId: 'u6', advisorId: 'a1', date: '2025-09-28', type: 'Meeting', notes: 'Urgent meeting regarding critical risk status. Student unresponsive to prior emails.', status: 'open' },
];

export const alerts: Alert[] = [
  { id: 'al1', userId: 'u1', date: '2025-10-10', message: 'Your attendance in MATH 201 dropped below 90%. Current rate: 87%.', read: true, category: 'attendance' },
  { id: 'al2', userId: 'u1', date: '2025-10-15', message: 'Assignment "Problem Set 3" is due in 3 days.', read: false, category: 'grade' },
  { id: 'al3', userId: 'u2', date: '2025-09-20', message: 'Risk level elevated to HIGH. Attendance in MATH 201: 61%. Please contact your advisor.', read: false, category: 'risk' },
  { id: 'al4', userId: 'u2', date: '2025-10-02', message: 'Missing assignment detected: "Problem Set 2" not submitted.', read: true, category: 'grade' },
  { id: 'al5', userId: 'u2', date: '2025-10-09', message: 'Advisor Carlos Vega has logged an intervention on your account.', read: false, category: 'system' },
];

export const transcriptData: TranscriptEntry[] = [
  { term: 'Spring 2024', courseCode: 'ENG 101', courseName: 'Composition I', credits: 3, grade: 'A', gpaPoints: 4.0 },
  { term: 'Spring 2024', courseCode: 'MATH 101', courseName: 'Precalculus', credits: 4, grade: 'B+', gpaPoints: 3.3 },
  { term: 'Spring 2024', courseCode: 'CS 100', courseName: 'Intro to Computing', credits: 3, grade: 'A', gpaPoints: 4.0 },
  { term: 'Fall 2024', courseCode: 'MATH 150', courseName: 'Calculus I', credits: 4, grade: 'A-', gpaPoints: 3.7 },
  { term: 'Fall 2024', courseCode: 'CS 210', courseName: 'Object-Oriented Programming', credits: 3, grade: 'A', gpaPoints: 4.0 },
  { term: 'Fall 2024', courseCode: 'PHYS 100', courseName: 'Physics I', credits: 4, grade: 'B+', gpaPoints: 3.3 },
  { term: 'Spring 2025', courseCode: 'CS 250', courseName: 'Discrete Mathematics', credits: 3, grade: 'A-', gpaPoints: 3.7 },
  { term: 'Spring 2025', courseCode: 'STAT 200', courseName: 'Statistics for Engineers', credits: 3, grade: 'B', gpaPoints: 3.0 },
];

export const gpaHistory = [
  { term: 'Sp 2024', gpa: 3.7 },
  { term: 'Fa 2024', gpa: 3.7 },
  { term: 'Sp 2025', gpa: 3.4 },
  { term: 'Fa 2025', gpa: 3.7 },
];

export const riskHistory = [
  { week: 'Wk 1', score: 10 },
  { week: 'Wk 2', score: 12 },
  { week: 'Wk 3', score: 15 },
  { week: 'Wk 4', score: 20 },
  { week: 'Wk 5', score: 42 },
  { week: 'Wk 6', score: 78 },
];
