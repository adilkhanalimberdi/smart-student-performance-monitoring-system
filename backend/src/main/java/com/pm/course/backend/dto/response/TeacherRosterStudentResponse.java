package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;
import lombok.Builder;

import java.math.BigDecimal;
import java.util.UUID;

@Builder
public record TeacherRosterStudentResponse(
		UUID enrollmentId,
		UUID studentId,
		String studentName,
		String studentEmail,
		BigDecimal currentScore,
		BigDecimal projectedFinalScore,
		BigDecimal absenceRate,
		RiskLevel riskIndicator
) {}
