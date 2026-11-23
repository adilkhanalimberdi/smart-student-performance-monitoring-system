package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** How an intervention ended (US19). */
public record InterventionResolveRequest(
		@NotBlank(message = "Write the outcome")
		@Size(max = 2000, message = "An outcome is at most 2000 characters")
		String outcome
) {}
