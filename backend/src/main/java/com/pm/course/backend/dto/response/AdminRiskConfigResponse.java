package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.math.BigDecimal;
import java.time.Instant;

@Builder
public record AdminRiskConfigResponse(
		BigDecimal attendanceWeight,
		BigDecimal scoreWeight,
		BigDecimal missedWeight,
		BigDecimal mediumThreshold,
		BigDecimal highThreshold,
		BigDecimal attendanceWarn,
		BigDecimal attendanceCrit,
		BigDecimal scoreWarn,
		BigDecimal scoreCrit,
		Instant updatedAt,
		String updatedBy
) {}
