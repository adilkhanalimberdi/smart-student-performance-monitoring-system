package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record AdvisorStudentResponse(
		UUID id,
		String fullName,
		String sduStudentId,
		String program,
		BigDecimal cumulativeGpa,
		BigDecimal riskScore,
		RiskLevel riskLevel,
		SduConnectionStatus sduStatus,
		Instant lastSyncAt
) {}
