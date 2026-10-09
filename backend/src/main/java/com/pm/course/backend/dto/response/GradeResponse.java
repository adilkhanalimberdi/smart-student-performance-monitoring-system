package com.pm.course.backend.dto.response;

import java.math.BigDecimal;

public record GradeResponse(
		int year,
		int term,
		String lesson,
		BigDecimal grade,
		String letterGrade,
		BigDecimal credits,
		BigDecimal ects,
		String pfGrade,
		BigDecimal finGrade
) {}
