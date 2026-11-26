package com.pm.course.backend.dto.response;

import com.pm.course.backend.model.entity.AiConversation;

import java.time.Instant;
import java.util.UUID;

public record AssistantConversationResponse(UUID id, UUID studentId, String title, Instant createdAt, Instant updatedAt) {

	public static AssistantConversationResponse from(AiConversation conversation) {
		return new AssistantConversationResponse(conversation.getId(), conversation.getStudentId(), conversation.getTitle(),
				conversation.getCreatedAt(), conversation.getUpdatedAt());
	}

}
