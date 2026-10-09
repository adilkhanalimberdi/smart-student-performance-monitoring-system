package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduScheduleItem(
		@JsonProperty("course_code") Object courseCode,
		@JsonProperty("course_name") @JsonAlias("course") Object courseName,
		Object section,
		@JsonProperty("lesson_type") Object lessonType,
		@JsonProperty("day_of_week") @JsonAlias("weekday") Object dayOfWeek,
		@JsonProperty("start_time") Object startTime,
		@JsonProperty("end_time") Object endTime,
		Object room,
		Object building,
		Object teacher,
		@JsonProperty("is_online") Boolean isOnline,
		Integer year,
		Integer term
) {}
