package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.entity.Intervention;

import java.time.Instant;
import java.util.UUID;

/**
 * One intervention. {@code studentName} lets the Follow-ups page list several students without another request;
 * {@code advisorName} shows who wrote it after a student changed advisors.
 */
public record InterventionResponse(
		UUID id,
		UUID studentId,
		String studentName,
		String advisorName,
		String note,
		String status,
		String outcome,
		Instant createdAt,
		Instant resolvedAt
) {

	public static InterventionResponse from(Intervention intervention, String studentName, String advisorName) {
		return new InterventionResponse(intervention.getId(), intervention.getStudentId(), studentName, advisorName,
				intervention.getNote(), intervention.getStatus().name(), intervention.getOutcome(),
				intervention.getCreatedAt(), intervention.getResolvedAt());
	}

}
