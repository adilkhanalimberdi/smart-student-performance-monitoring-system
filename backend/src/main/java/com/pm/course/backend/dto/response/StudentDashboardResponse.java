package com.pm.course.backend.dto.response;

import java.time.Instant;
import java.util.List;

public record StudentDashboardResponse(
		StudentSummaryResponse student,
		SduStatusResponse sdu,
		PeriodResponse currentPeriod,
		List<CourseStatusResponse> courses,
		List<RiskPointResponse> riskHistory,
		List<AlertResponse> alerts,
		Instant fetchedAt,
		List<RiskDriverResponse> riskDrivers,
		RiskLevelsResponse riskLevels
) {}
