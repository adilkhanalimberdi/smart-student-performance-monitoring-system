package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduPeriod(
		Integer year,
		Integer term
) {}
