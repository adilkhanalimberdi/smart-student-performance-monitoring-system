package com.pm.course.backend.integration.sdu.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public record SduAcademicProfile(
		Object program,
		Object advisor,
		@JsonProperty("grant_type") Object grantType,
		@JsonProperty("sdu_status") Object sduStatus,
		@JsonProperty("fetched_at") String fetchedAt
) {}
