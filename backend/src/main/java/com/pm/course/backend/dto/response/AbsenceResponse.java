package com.pm.course.backend.dto.response;

import java.math.BigDecimal;

/**
 * SDU course absence percentage; not an attendance rate.
 */
public record AbsenceResponse(
		int year,
		int term,
		String lesson,
		BigDecimal absencePercent
) {}
