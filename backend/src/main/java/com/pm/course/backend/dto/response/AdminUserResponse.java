package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.UserRole;
import lombok.Builder;

import java.time.Instant;
import java.util.UUID;

@Builder
public record AdminUserResponse(
		UUID id,
		String username,
		String email,
		String fullName,
		UserRole role,
		boolean isActive,
		Instant createdAt
) {}
