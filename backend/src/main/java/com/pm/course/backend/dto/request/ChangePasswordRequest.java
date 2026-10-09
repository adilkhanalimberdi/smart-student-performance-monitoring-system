package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
		@NotBlank(message = "Current password is required")
		String currentPassword,

		@NotBlank(message = "New password is required")
		@Size(min = 10, max = 128, message = "New password must be 10 to 128 characters long")
		String newPassword
) {}
