package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.enums.AssignmentType;
import lombok.Builder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Builder
public record TeacherAssignmentResponse(
		UUID id,
		String title,
		AssignmentType type,
		BigDecimal weight,
		BigDecimal maxScore,
		LocalDate dueDate
) {}
