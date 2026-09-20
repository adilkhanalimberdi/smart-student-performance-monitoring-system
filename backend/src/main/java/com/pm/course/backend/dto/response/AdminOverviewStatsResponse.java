package com.pm.course.backend.dto.response;

import lombok.Builder;

@Builder
public record AdminOverviewStatsResponse(
		long studentCount,
		long teacherCount,
		long advisorCount,
		long adminCount,
		long activeAccountsCount,
		long totalAccountsCount,
		long coursesCount,
		long offeringsCount,
		long enrollmentsCount,
		long highRiskStudentsCount,
		long mediumRiskStudentsCount,
		String termName
) {}
