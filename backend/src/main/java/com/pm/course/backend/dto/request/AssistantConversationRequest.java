package com.pm.course.backend.dto.request;

import java.util.UUID;

/** A new conversation; advisors name the assigned student it is about, students always talk about themselves. */
public record AssistantConversationRequest(UUID studentId) {}
