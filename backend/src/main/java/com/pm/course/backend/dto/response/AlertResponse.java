package com.pm.course.backend.dto.response;

import java.time.Instant;
import java.util.UUID;

public record AlertResponse(
		UUID id,
		UUID relatedStudentId,
		String title,
		String message,
		String alertType,
		String severity,
		boolean isRead,
		Instant createdAt
) {}
