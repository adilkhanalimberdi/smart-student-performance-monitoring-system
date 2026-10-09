package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;

public record SduLoginCodeRequest(
		@NotBlank(message = "Code is required")
		String code
) {}
