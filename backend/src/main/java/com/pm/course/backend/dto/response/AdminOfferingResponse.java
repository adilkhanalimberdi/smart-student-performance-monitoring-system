package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.util.UUID;

@Builder
public record AdminOfferingResponse(
		UUID id,
		UUID courseId,
		String courseCode,
		String courseName,
		UUID teacherId,
		String teacherName,
		String teacherUsername,
		String termName,
		String section,
		long enrollmentCount
) {}
