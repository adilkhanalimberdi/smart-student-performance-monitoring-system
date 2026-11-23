package com.pm.course.backend.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * A question to the assistant.
 *
 * @param content         the question, up to 2000 characters
 * @param clientMessageId chosen by the client per question, so a repeated request is stored once
 */
public record AssistantMessageRequest(
		@NotBlank(message = "Write a question")
		@Size(max = 2000, message = "A question can be at most 2000 characters")
		String content,
		UUID clientMessageId
) {}
