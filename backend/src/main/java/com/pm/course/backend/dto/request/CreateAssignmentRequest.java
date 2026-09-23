package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.AssignmentType;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;

@Builder
public record CreateAssignmentRequest(
		@NotBlank(message = "Assignment title is required")
		String title,

		@NotNull(message = "Assignment type is required")
		AssignmentType type,

		@NotNull(message = "Weight is required")
		@DecimalMin(value = "0.0", message = "Weight must be at least 0%")
		@DecimalMax(value = "100.0", message = "Weight cannot exceed 100%")
		BigDecimal weight,

		@NotNull(message = "Max score is required")
		@DecimalMin(value = "1.0", message = "Max score must be at least 1")
		BigDecimal maxScore,

		LocalDate dueDate
) {}
