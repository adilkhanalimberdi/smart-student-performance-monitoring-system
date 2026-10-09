package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Numeric-looking fields are kept as raw JSON values and parsed leniently, since SDU may send strings.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record SduGrade(
		Object lesson,
		Integer year,
		Integer term,
		Object grade,
		@JsonProperty("letter_grade") Object letterGrade,
		Object credits,
		Object ects,
		@JsonProperty("pf_grade") Object pfGrade,
		@JsonProperty("fin_grade") Object finGrade
) {}
