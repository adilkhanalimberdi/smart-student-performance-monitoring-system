package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.util.UUID;

@Builder
public record TeacherOfferingSummaryResponse(
		UUID id,
		UUID courseId,
		String courseCode,
		String courseName,
		String termName,
		String section,
		int enrollmentCount,
		int highRiskCount,
		int mediumRiskCount,
		int lowRiskCount
) {}
