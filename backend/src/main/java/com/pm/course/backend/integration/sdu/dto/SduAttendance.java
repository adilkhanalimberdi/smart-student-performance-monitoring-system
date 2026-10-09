package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * {@code absencePercent} is the SDU course absence percentage, not an attendance rate.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record SduAttendance(
		Object lesson,
		Integer year,
		Integer term,
		@JsonProperty("absence_percent") Object absencePercent
) {}
