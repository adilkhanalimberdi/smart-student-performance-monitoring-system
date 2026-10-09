package com.pm.course.backend.dto.response;

public record ScheduleEntryResponse(
		String courseCode,
		String courseName,
		String section,
		String lessonType,
		String dayOfWeek,
		String startTime,
		String endTime,
		String room,
		String building,
		String teacher,
		Boolean isOnline
) {}
