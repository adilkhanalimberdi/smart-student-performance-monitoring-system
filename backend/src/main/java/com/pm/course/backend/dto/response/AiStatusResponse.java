package com.pm.course.backend.dto.response;

/**
 * Which AI features the frontend shows.
 *
 * @param isEnabled         an AI provider is configured
 * @param isInsightsEnabled the advisor's risk insight is on (US18)
 * @param isChatEnabled     the assistant chat is on
 * @param provider          GEMINI or OPENROUTER for the privacy note, or null while AI is off or for another service
 */
public record AiStatusResponse(boolean isEnabled, boolean isInsightsEnabled, boolean isChatEnabled, String provider) {}
