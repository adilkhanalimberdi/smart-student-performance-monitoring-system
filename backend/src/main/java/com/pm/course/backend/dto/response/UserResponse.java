package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.UserRole;

import java.util.UUID;

public record UserResponse(
		UUID id,
		String username,
		String email,
		String fullName,
		UserRole role,
		boolean isActive
) {}
