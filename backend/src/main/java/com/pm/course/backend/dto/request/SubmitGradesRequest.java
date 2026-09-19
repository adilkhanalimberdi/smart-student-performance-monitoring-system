package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Builder
public record SubmitGradesRequest(
		@NotEmpty(message = "Grades list cannot be empty")
		List<GradeEntry> grades
) {
	@Builder
	public record GradeEntry(
			@NotNull(message = "Enrollment ID is required")
			UUID enrollmentId,

			@NotNull(message = "Assignment ID is required")
			UUID assignmentId,

			BigDecimal score
	) {}
}
