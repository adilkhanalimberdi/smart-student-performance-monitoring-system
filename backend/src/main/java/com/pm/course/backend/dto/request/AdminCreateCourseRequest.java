package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Builder;

@Builder
public record AdminCreateCourseRequest(
		@NotBlank(message = "Course code is required")
		String code,

		@NotBlank(message = "Course name is required")
		String name,

		String description,

		@Min(value = 1, message = "Credits must be at least 1")
		int credits
) {}
