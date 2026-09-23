package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.AssignmentType;
import com.pm.course.backend.model.enums.AttendanceStatus;
import com.pm.course.backend.model.enums.RiskLevel;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Builder
public record StudentPerformanceDetailResponse(
		UUID studentId,
		String studentName,
		String studentEmail,
		String faculty,
		String program,
		int studyYear,
		BigDecimal cumulativeGpa,
		BigDecimal currentRiskScore,
		RiskLevel overallRiskLevel,
		UUID offeringId,
		String courseCode,
		String courseName,
		String termName,
		String section,
		BigDecimal currentScore,
		BigDecimal projectedFinalScore,
		BigDecimal absenceRate,
		RiskLevel courseRiskIndicator,
		List<AssignmentGradeItem> assignmentGrades,
		List<AttendanceItem> attendanceHistory
) {
	@Builder
	public record AssignmentGradeItem(
			UUID assignmentId,
			String title,
			AssignmentType type,
			BigDecimal weight,
			BigDecimal maxScore,
			BigDecimal score,
			Instant gradedAt
	) {}

	@Builder
	public record AttendanceItem(
			UUID sessionId,
			LocalDate sessionDate,
			String topic,
			AttendanceStatus status,
			Instant markedAt
	) {}
}
