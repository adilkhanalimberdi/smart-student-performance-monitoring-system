package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.util.List;
import java.util.UUID;

@Builder
public record TeacherGradebookResponse(
		UUID offeringId,
		String courseCode,
		String courseName,
		String termName,
		String section,
		List<TeacherAssignmentResponse> assignments,
		List<TeacherGradebookRowResponse> rows
) {}
