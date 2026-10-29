package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;

/**
 * One part of the student's risk score, largest first in the dashboard.
 *
 * @param metric      ABSENCE (highest course absence %), CURRENT_GRADE (average grade this term) or GPA (cumulative)
 * @param level       how this metric alone reads against its cutoffs
 * @param points      points of the risk score (0..100) that come from this metric
 * @param value       the metric's value: absence %, average grade or GPA
 * @param course      the course behind it: most absences, or lowest grade; null for GPA
 * @param courseValue that course's absence % or grade
 * @param warn        the metric's warning cutoff
 * @param crit        the metric's critical cutoff
 */
public record RiskDriverResponse(
		String metric,
		RiskLevel level,
		BigDecimal points,
		BigDecimal value,
		String course,
		BigDecimal courseValue,
		BigDecimal warn,
		BigDecimal crit
) {}
