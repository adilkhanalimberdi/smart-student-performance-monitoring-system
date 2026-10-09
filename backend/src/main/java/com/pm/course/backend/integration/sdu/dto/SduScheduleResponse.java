package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduScheduleResponse(
		List<SduScheduleItem> schedule,
		@JsonProperty("fetched_at") String fetchedAt
) {}
