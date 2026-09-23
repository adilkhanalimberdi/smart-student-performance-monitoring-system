package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.util.List;
import java.util.UUID;

@Builder
public record TeacherOfferingDetailResponse(
		UUID id,
		UUID courseId,
		String courseCode,
		String courseName,
		String description,
		int credits,
		String termName,
		String section,
		int enrollmentCount,
		List<TeacherRosterStudentResponse> roster,
		List<TeacherAssignmentResponse> assignments,
		List<TeacherSessionResponse> sessions
) {}
