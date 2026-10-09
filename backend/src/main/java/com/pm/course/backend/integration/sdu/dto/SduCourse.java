package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * A curriculum row from /courses, or a transcript row from /transcript (which adds the grade fields).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record SduCourse(
		Object semester,
		@JsonProperty("course_code") Object courseCode,
		@JsonProperty("course_name") Object courseName,
		Object credits,
		Object ects,
		Boolean passed,
		@JsonProperty("course_type") Object courseType,
		@JsonProperty("elective_group") Object electiveGroup,
		@JsonProperty("theory_hours") Object theoryHours,
		@JsonProperty("practice_hours") Object practiceHours,
		Object requisites,
		Object status,
		Object grade,
		@JsonProperty("grade_percent") Object gradePercent,
		@JsonProperty("letter_grade") Object letterGrade,
		@JsonProperty("grade_point") Object gradePoint,
		@JsonProperty("traditional_grade") Object traditionalGrade
) {}
