package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduProfile(
		@JsonProperty("student_id") Object studentId,
		String fullname,
		String email,
		@JsonProperty("fetched_at") String fetchedAt
) {}
