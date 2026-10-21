package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * One course on one page: grade, absences, timetable slots and study-plan information.
 */
public record CourseDetailResponse(
		String lesson,
		int year,
		int term,
		GradeResponse grade,
		BigDecimal absencePercent,
		String absenceStatus,
		BigDecimal absenceLimitPercent,
		RiskLevel riskLevel,
		List<ScheduleEntryResponse> schedule,
		CurriculumCourseResponse studyPlan,
		Instant fetchedAt
) {}
