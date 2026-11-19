package com.pm.course.backend.dto.response;

/**
 * Which AI features the frontend shows.
 *
 * @param enabled  an AI provider is configured
 * @param insights the advisor's risk insight is on (US18)
 * @param chat     the assistant chat is on
 * @param provider name of the AI service for the privacy note, or null while AI is off
 */
public record AiStatusResponse(boolean enabled, boolean insights, boolean chat, String provider) {}
