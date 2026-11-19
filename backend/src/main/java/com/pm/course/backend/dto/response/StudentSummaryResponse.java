package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Builder
public record StudentSummaryResponse(
		UUID id,
		String fullName,
		String sduStudentId,
		String email,
		String program,
		UUID advisorId,
		String advisorName,
		String sduAdvisorName,
		String grantType,
		String sduStatus,
		BigDecimal cumulativeGpa,
		Integer totalCredits,
		Integer totalEcts,
		BigDecimal riskScore,
		RiskLevel riskLevel,
		Instant riskComputedAt
) {}
