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
		String updatedBy,
		/* Students rescored with the new formula; only set in the answer to a settings change */
		Integer recalculatedStudents
) {

	public AdminRiskConfigResponse withRecalculatedStudents(int count) {
		return new AdminRiskConfigResponse(absenceWeight, gradeWeight, gpaWeight, mediumThreshold, highThreshold, absenceWarn,
				absenceCrit, gradeWarn, gradeCrit, gpaWarn, gpaCrit, updatedAt, updatedBy, count);
	}

}
