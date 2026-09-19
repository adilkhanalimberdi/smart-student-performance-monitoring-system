package com.pm.course.backend.dto.request;

import com.pm.course.backend.model.enums.AttendanceStatus;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Builder
public record MarkAttendanceRequest(
		@NotNull(message = "Session date is required")
		LocalDate sessionDate,

		String topic,

		@NotEmpty(message = "Attendance records cannot be empty")
		List<AttendanceEntry> records
) {
	@Builder
	public record AttendanceEntry(
			@NotNull(message = "Enrollment ID is required")
			UUID enrollmentId,

			@NotNull(message = "Status is required")
			AttendanceStatus status
	) {}
}
