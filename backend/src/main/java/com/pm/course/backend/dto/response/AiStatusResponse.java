package com.pm.course.backend.dto.response;

/**
 * Which AI features the frontend shows.
 *
 * @param isEnabled         an AI provider is configured
 * @param isInsightsEnabled the advisor's risk insight is on (US18)
 * @param isChatEnabled     the assistant chat is on
 * @param provider          CLAUDE, GEMINI, OPENROUTER or OTHER for the privacy note, or null while AI is off
 * @param fallbackProvider  the service asked when the first one fails, or null when there is none
 */
public record AiStatusResponse(boolean isEnabled, boolean isInsightsEnabled, boolean isChatEnabled, String provider,
							   String fallbackProvider) {}
