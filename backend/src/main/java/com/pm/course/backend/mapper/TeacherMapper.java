package com.pm.course.backend.mapper;

import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.AttendanceStatus;
import com.pm.course.backend.model.enums.RiskLevel;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.*;
import java.util.stream.Collectors;

@Component
public class TeacherMapper {

	public TeacherOfferingSummaryResponse toOfferingSummaryResponse(CourseOffering offering, List<Enrollment> enrollments) {
		int highRisk = (int) enrollments.stream().filter(e -> e.getRiskIndicator() == RiskLevel.HIGH).count();
		int mediumRisk = (int) enrollments.stream().filter(e -> e.getRiskIndicator() == RiskLevel.MEDIUM).count();
		int lowRisk = (int) enrollments.stream().filter(e -> e.getRiskIndicator() == RiskLevel.LOW).count();

		return TeacherOfferingSummaryResponse.builder()
				.id(offering.getId())
				.courseId(offering.getCourse().getId())
				.courseCode(offering.getCourse().getCode())
				.courseName(offering.getCourse().getName())
				.termName(offering.getTermName())
				.section(offering.getSection())
				.enrollmentCount(enrollments.size())
				.highRiskCount(highRisk)
				.mediumRiskCount(mediumRisk)
				.lowRiskCount(lowRisk)
				.build();
	}

	public TeacherAssignmentResponse toAssignmentResponse(Assignment assignment) {
		return TeacherAssignmentResponse.builder()
				.id(assignment.getId())
				.title(assignment.getTitle())
				.type(assignment.getType())
				.weight(assignment.getWeight())
				.maxScore(assignment.getMaxScore())
				.dueDate(assignment.getDueDate())
				.build();
	}

	public TeacherRosterStudentResponse toRosterStudentResponse(Enrollment enrollment) {
		return TeacherRosterStudentResponse.builder()
				.enrollmentId(enrollment.getId())
				.studentId(enrollment.getStudent().getId())
				.studentName(enrollment.getStudent().getFullName())
				.studentEmail(enrollment.getStudent().getEmail())
				.currentScore(enrollment.getCurrentScore())
				.projectedFinalScore(enrollment.getProjectedFinalScore())
				.absenceRate(enrollment.getAbsenceRate())
				.riskIndicator(enrollment.getRiskIndicator())
				.build();
	}

	public TeacherSessionResponse toSessionResponse(ClassSession session, List<AttendanceRecord> records) {
		int present = (int) records.stream().filter(r -> r.getStatus() == AttendanceStatus.PRESENT).count();
		int absent = (int) records.stream().filter(r -> r.getStatus() == AttendanceStatus.ABSENT).count();
		int late = (int) records.stream().filter(r -> r.getStatus() == AttendanceStatus.LATE).count();
		int excused = (int) records.stream().filter(r -> r.getStatus() == AttendanceStatus.EXCUSED).count();

		return TeacherSessionResponse.builder()
				.id(session.getId())
				.sessionDate(session.getSessionDate())
				.topic(session.getTopic())
				.presentCount(present)
				.absentCount(absent)
				.lateCount(late)
				.excusedCount(excused)
				.build();
	}

	public TeacherOfferingDetailResponse toOfferingDetailResponse(
			CourseOffering offering,
			List<Enrollment> enrollments,
			List<Assignment> assignments,
			List<ClassSession> sessions,
			Map<UUID, List<AttendanceRecord>> sessionRecordsMap
	) {
		List<TeacherRosterStudentResponse> roster = enrollments.stream()
				.map(this::toRosterStudentResponse)
				.collect(Collectors.toList());

		List<TeacherAssignmentResponse> assignmentResponses = assignments.stream()
				.map(this::toAssignmentResponse)
				.collect(Collectors.toList());

		List<TeacherSessionResponse> sessionResponses = sessions.stream()
				.map(s -> toSessionResponse(s, sessionRecordsMap.getOrDefault(s.getId(), Collections.emptyList())))
				.collect(Collectors.toList());

		return TeacherOfferingDetailResponse.builder()
				.id(offering.getId())
				.courseId(offering.getCourse().getId())
				.courseCode(offering.getCourse().getCode())
				.courseName(offering.getCourse().getName())
				.description(offering.getCourse().getDescription())
				.credits(offering.getCourse().getCredits())
				.termName(offering.getTermName())
				.section(offering.getSection())
				.enrollmentCount(enrollments.size())
				.roster(roster)
				.assignments(assignmentResponses)
				.sessions(sessionResponses)
				.build();
	}

	public TeacherGradebookResponse toGradebookResponse(
			CourseOffering offering,
			List<Assignment> assignments,
			List<Enrollment> enrollments,
			Map<UUID, Map<UUID, BigDecimal>> enrollmentGrades
	) {
		List<TeacherAssignmentResponse> assignmentResponses = assignments.stream()
				.map(this::toAssignmentResponse)
				.collect(Collectors.toList());

		List<TeacherGradebookRowResponse> rows = enrollments.stream().map(e -> TeacherGradebookRowResponse.builder()
				.enrollmentId(e.getId())
				.studentId(e.getStudent().getId())
				.studentName(e.getStudent().getFullName())
				.studentEmail(e.getStudent().getEmail())
				.currentScore(e.getCurrentScore())
				.grades(enrollmentGrades.getOrDefault(e.getId(), Collections.emptyMap()))
				.build()
		).collect(Collectors.toList());

		return TeacherGradebookResponse.builder()
				.offeringId(offering.getId())
				.courseCode(offering.getCourse().getCode())
				.courseName(offering.getCourse().getName())
				.termName(offering.getTermName())
				.section(offering.getSection())
				.assignments(assignmentResponses)
				.rows(rows)
				.build();
	}

	public StudentPerformanceDetailResponse toStudentPerformanceDetailResponse(
			CourseOffering offering,
			Enrollment enrollment,
			StudentProfile profile,
			List<Assignment> assignments,
			Map<UUID, AssignmentGrade> gradeMap,
			List<AttendanceRecord> attendanceRecords
	) {
		User student = enrollment.getStudent();

		List<StudentPerformanceDetailResponse.AssignmentGradeItem> assignmentItems = assignments.stream().map(a -> {
			AssignmentGrade g = gradeMap.get(a.getId());
			return StudentPerformanceDetailResponse.AssignmentGradeItem.builder()
					.assignmentId(a.getId())
					.title(a.getTitle())
					.type(a.getType())
					.weight(a.getWeight())
					.maxScore(a.getMaxScore())
					.score(g != null ? g.getScore() : null)
					.gradedAt(g != null ? g.getGradedAt() : null)
					.build();
		}).collect(Collectors.toList());

		List<StudentPerformanceDetailResponse.AttendanceItem> attendanceItems = attendanceRecords.stream().map(r ->
				StudentPerformanceDetailResponse.AttendanceItem.builder()
						.sessionId(r.getSession().getId())
						.sessionDate(r.getSession().getSessionDate())
						.topic(r.getSession().getTopic())
						.status(r.getStatus())
						.markedAt(r.getMarkedAt())
						.build()
		).sorted(Comparator.comparing(StudentPerformanceDetailResponse.AttendanceItem::sessionDate).reversed())
		.collect(Collectors.toList());

		return StudentPerformanceDetailResponse.builder()
				.studentId(student.getId())
				.studentName(student.getFullName())
				.studentEmail(student.getEmail())
				.faculty(profile != null ? profile.getFaculty() : "Engineering & Natural Sciences")
				.program(profile != null ? profile.getProgram() : "Computer Science")
				.studyYear(profile != null ? profile.getStudyYear() : 3)
				.cumulativeGpa(profile != null ? profile.getCumulativeGpa() : new BigDecimal("3.20"))
				.currentRiskScore(profile != null ? profile.getCurrentRiskScore() : new BigDecimal("25.0"))
				.overallRiskLevel(profile != null ? profile.getRiskLevel() : RiskLevel.LOW)
				.offeringId(offering.getId())
				.courseCode(offering.getCourse().getCode())
				.courseName(offering.getCourse().getName())
				.termName(offering.getTermName())
				.section(offering.getSection())
				.currentScore(enrollment.getCurrentScore())
				.projectedFinalScore(enrollment.getProjectedFinalScore())
				.absenceRate(enrollment.getAbsenceRate())
				.courseRiskIndicator(enrollment.getRiskIndicator())
				.assignmentGrades(assignmentItems)
				.attendanceHistory(attendanceItems)
				.build();
	}

}
