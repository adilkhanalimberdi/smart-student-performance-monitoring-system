package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.math.BigDecimal;

@Builder
public record AdminRiskConfigRequest(
		@NotNull(message = "Absence weight is required")
		@DecimalMin("0") @DecimalMax("100")
		BigDecimal absenceWeight,

		@NotNull(message = "Grade weight is required")
		@DecimalMin("0") @DecimalMax("100")
		BigDecimal gradeWeight,

		@NotNull(message = "GPA weight is required")
		@DecimalMin("0") @DecimalMax("100")
		BigDecimal gpaWeight,

		@NotNull(message = "Medium threshold is required")
		BigDecimal mediumThreshold,

		@NotNull(message = "High threshold is required")
		BigDecimal highThreshold,

		@NotNull(message = "Absence warning cutoff is required")
		BigDecimal absenceWarn,

		@NotNull(message = "Absence critical cutoff is required")
		BigDecimal absenceCrit,

		@NotNull(message = "Grade warning cutoff is required")
		BigDecimal gradeWarn,

		@NotNull(message = "Grade critical cutoff is required")
		BigDecimal gradeCrit,

		@NotNull(message = "GPA warning cutoff is required")
		BigDecimal gpaWarn,

		@NotNull(message = "GPA critical cutoff is required")
		BigDecimal gpaCrit
) {}
