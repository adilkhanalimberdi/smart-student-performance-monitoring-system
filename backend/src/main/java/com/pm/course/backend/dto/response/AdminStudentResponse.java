package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Builder
public record AdminStudentResponse(
		UUID id,
		String fullName,
		String sduStudentId,
		String email,
		String program,
		UUID advisorId,
		String advisorName,
		BigDecimal cumulativeGpa,
		BigDecimal riskScore,
		RiskLevel riskLevel,
		boolean isActive,
		SduConnectionStatus sduStatus,
		Instant lastSyncAt,
		SyncStatus lastSyncStatus,
		/* Error code of every dataset that is failing; empty when none is */
		Map<String, String> datasetErrors,
		boolean syncing,
		Instant lastSuccessAt,
		List<String> failedDatasets,
		Instant sduExpiresAt,
		/* Connected, but SDU access ends within SduConnection.MONITORING_WINDOW */
		boolean sduExpiresSoon
) {}
