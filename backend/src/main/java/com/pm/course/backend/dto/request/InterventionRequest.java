package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** What the advisor did or agreed with the student (US19). */
public record InterventionRequest(
		@NotBlank(message = "Write what was done")
		@Size(max = 2000, message = "A note is at most 2000 characters")
		String note
) {}
