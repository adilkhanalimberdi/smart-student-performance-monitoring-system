package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.util.UUID;

@Builder
public record AdminCreateOfferingRequest(
		@NotNull(message = "Course ID is required")
		UUID courseId,

		@NotNull(message = "Teacher ID is required")
		UUID teacherId,

		@NotBlank(message = "Term name is required")
		String termName,

		@NotBlank(message = "Section is required")
		String section
) {}
