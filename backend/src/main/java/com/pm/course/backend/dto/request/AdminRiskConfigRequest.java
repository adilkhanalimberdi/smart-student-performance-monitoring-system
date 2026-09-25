package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.math.BigDecimal;

@Builder
public record AdminRiskConfigRequest(
		@NotNull(message = "Attendance weight is required")
		BigDecimal attendanceWeight,

		@NotNull(message = "Score weight is required")
		BigDecimal scoreWeight,

		@NotNull(message = "Missed assignments weight is required")
		BigDecimal missedWeight,

		@NotNull(message = "Medium threshold is required")
		BigDecimal mediumThreshold,

		@NotNull(message = "High threshold is required")
		BigDecimal highThreshold,

		@NotNull(message = "Attendance warning cutoff is required")
		BigDecimal attendanceWarn,

		@NotNull(message = "Attendance critical cutoff is required")
		BigDecimal attendanceCrit,

		@NotNull(message = "Score warning cutoff is required")
		BigDecimal scoreWarn,

		@NotNull(message = "Score critical cutoff is required")
		BigDecimal scoreCrit
) {}
