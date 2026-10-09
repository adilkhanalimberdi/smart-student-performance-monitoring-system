package com.pm.course.backend.dto.response;

import java.math.BigDecimal;

public record CurriculumCourseResponse(
		Integer semester,
		String courseCode,
		String courseName,
		BigDecimal credits,
		BigDecimal ects,
		Boolean passed,
		String courseType,
		String electiveGroup,
		String requisites,
		String status
) {}
