package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.Builder;

import java.util.UUID;

@Builder
public record AdminEnrollStudentRequest(
		@NotNull(message = "Student ID is required")
		UUID studentId
) {}
