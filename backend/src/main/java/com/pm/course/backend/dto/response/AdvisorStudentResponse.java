package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * One row of the advisor's student list (US16), with everything the list shows computed on the server for the whole
 * page at once.
 *
 * @param riskComputedAt when the score was last calculated; null means the score is not known yet
 * @param mainFactor     the largest part of the score, or null when no part has data
 * @param trend          RISING, FALLING or FLAT from the two newest score changes, or null with fewer than two
 * @param lastSyncAt     last sync attempt
 * @param lastSuccessAt  last sync with no dataset left failing
 * @param isDataStale    the SDU connection does not work or a dataset failed, so the data may be old
 */
public record AdvisorStudentResponse(
		UUID id,
		String fullName,
		String sduStudentId,
		String program,
		BigDecimal cumulativeGpa,
		BigDecimal riskScore,
		RiskLevel riskLevel,
		Instant riskComputedAt,
		MainFactor mainFactor,
		String trend,
		SduConnectionStatus sduStatus,
		Instant lastSyncAt,
		Instant lastSuccessAt,
		boolean isDataStale,
		/* Interventions (US19) not resolved yet */
		long openInterventionCount
) {

	/**
	 * @param metric ABSENCE, CURRENT_GRADE or GPA
	 * @param points points of the score from this part
	 * @param course the course behind it, null for GPA
	 * @param value  the course's absence % or grade, or the GPA
	 */
	public record MainFactor(String metric, BigDecimal points, String course, BigDecimal value) {}

}
