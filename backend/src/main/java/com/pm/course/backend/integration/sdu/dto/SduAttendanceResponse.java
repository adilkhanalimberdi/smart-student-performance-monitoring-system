package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduAttendanceResponse(
		List<SduAttendance> attendance,
		@JsonProperty("fetched_at") String fetchedAt
) {}
