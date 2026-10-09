package com.pm.course.backend.dto.request;

import java.util.UUID;

/**
 * @param advisorId the advisor to assign, or null to unassign
 */
public record AdminAssignAdvisorRequest(
		UUID advisorId
) {}
