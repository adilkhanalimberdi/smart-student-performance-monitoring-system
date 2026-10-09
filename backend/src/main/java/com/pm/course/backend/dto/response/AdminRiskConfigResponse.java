package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.math.BigDecimal;
import java.time.Instant;

@Builder
public record AdminRiskConfigResponse(
		BigDecimal absenceWeight,
		BigDecimal gradeWeight,
		BigDecimal gpaWeight,
		BigDecimal mediumThreshold,
		BigDecimal highThreshold,
		BigDecimal absenceWarn,
		BigDecimal absenceCrit,
		BigDecimal gradeWarn,
		BigDecimal gradeCrit,
		BigDecimal gpaWarn,
		BigDecimal gpaCrit,
		Instant updatedAt,
		String updatedBy
) {}
