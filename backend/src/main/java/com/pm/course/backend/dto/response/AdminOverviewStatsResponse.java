package com.pm.course.backend.dto.response;

import lombok.Builder;

@Builder
public record AdminOverviewStatsResponse(
		long studentCount,
		long advisorCount,
		long adminCount,
		long activeAccountsCount,
		long totalAccountsCount,
		long sduConnectedCount,
		long sduReconnectNeededCount,
		long sduExpiringSoonCount,
		long syncFailedCount,
		long unassignedStudentsCount,
		long highRiskStudentsCount,
		long mediumRiskStudentsCount
) {}
