package com.pm.course.backend.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * How close each current-period course is to the critical absence limit set by the admin.
 */
public record AbsenceLimitResponse(
		BigDecimal warnPercent,
		BigDecimal criticalPercent,
		PeriodResponse period,
		List<Course> courses,
		Instant fetchedAt
) {

	/**
	 * @param status           OK, WARNING or CRITICAL
	 * @param remainingPercent percentage points left before the critical limit; zero once it is reached
	 * @param usedPercent      share of the critical limit already used (0..100)
	 */
	public record Course(
			String lesson,
			BigDecimal absencePercent,
			String status,
			BigDecimal remainingPercent,
			BigDecimal usedPercent
	) {}

}
