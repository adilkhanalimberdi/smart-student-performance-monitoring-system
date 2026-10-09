package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;

/**
 * One course of the current period: SDU grade and absence percentage (share of missed classes).
 */
public record CourseStatusResponse(
		String lesson,
		BigDecimal grade,
		String letterGrade,
		BigDecimal credits,
		BigDecimal absencePercent,
		RiskLevel riskLevel
) {}
