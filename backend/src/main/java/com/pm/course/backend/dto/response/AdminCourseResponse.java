package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.util.UUID;

@Builder
public record AdminCourseResponse(
		UUID id,
		String code,
		String name,
		String description,
		int credits
) {}
