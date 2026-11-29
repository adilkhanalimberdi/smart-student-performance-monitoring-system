package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * The editable part of a staff account (US3). Username and role do not change; students' profiles come from SDU.
 */
public record AdminUpdateUserRequest(
		@NotBlank(message = "Full name is required")
		@Size(max = 255, message = "Full name is too long")
		String fullName,

		@NotBlank(message = "Email is required")
		@Email(message = "Invalid email format")
		@Size(max = 255, message = "Email is too long")
		String email
) {}
