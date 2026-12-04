package com.pm.course.backend.dto.response;

import java.math.BigDecimal;

/**
 * Scores at which the overall level becomes medium and high, so the page can draw the scale of the current formula.
 */
public record RiskLevelsResponse(
		BigDecimal medium,
		BigDecimal high
) {}
