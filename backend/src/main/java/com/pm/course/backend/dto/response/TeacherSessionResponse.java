package com.pm.course.backend.dto.response;

import lombok.Builder;

import java.time.LocalDate;
import java.util.UUID;

@Builder
public record TeacherSessionResponse(
		UUID id,
		LocalDate sessionDate,
		String topic,
		int presentCount,
		int absentCount,
		int lateCount,
		int excusedCount
) {}
