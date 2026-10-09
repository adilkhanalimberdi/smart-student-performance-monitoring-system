package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.time.Instant;

public record RiskPointResponse(
		Instant computedAt,
		BigDecimal score,
		RiskLevel level
) {}
