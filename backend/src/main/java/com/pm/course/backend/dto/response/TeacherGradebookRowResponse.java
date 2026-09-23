package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@Builder
public record TeacherGradebookRowResponse(
		UUID enrollmentId,
		UUID studentId,
		String studentName,
		String studentEmail,
		BigDecimal currentScore,
		Map<UUID, BigDecimal> grades
) {}
