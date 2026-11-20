package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.entity.AiMessage;

import java.time.Instant;
import java.util.UUID;

/**
 * @param role    USER or ASSISTANT
 * @param status  PENDING while the assistant writes, then COMPLETE or FAILED
 */
public record AssistantMessageResponse(UUID id, String role, String content, String status, Instant createdAt) {

	public static AssistantMessageResponse from(AiMessage message) {
		return new AssistantMessageResponse(message.getId(), message.getRole().name(), message.getContent(),
				message.getStatus().name(), message.getCreatedAt());
	}

}
