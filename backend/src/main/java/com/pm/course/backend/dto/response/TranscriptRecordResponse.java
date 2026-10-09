package com.pm.course.backend.dto.response;

import java.math.BigDecimal;

public record TranscriptRecordResponse(
		Integer semester,
		String courseCode,
		String courseName,
		BigDecimal credits,
		BigDecimal ects,
		String grade,
		BigDecimal gradePercent,
		String letterGrade,
		BigDecimal gradePoint,
		String traditionalGrade
) {}
