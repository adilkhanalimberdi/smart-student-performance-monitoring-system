package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Builder;

import java.util.UUID;

@Builder
public record AdminCreateUserRequest(
		@NotBlank(message = "Username is required")
		String username,

		@NotBlank(message = "Email is required")
		@Email(message = "Invalid email format")
		String email,

		@NotBlank(message = "Password is required")
		@Size(min = 6, message = "Password must be at least 6 characters")
		String password,

		@NotBlank(message = "Full name is required")
		String fullName,

		@NotNull(message = "Role is required")
		UserRole role,

		String faculty,

		String program,

		Integer studyYear,

		UUID advisorId
) {}
