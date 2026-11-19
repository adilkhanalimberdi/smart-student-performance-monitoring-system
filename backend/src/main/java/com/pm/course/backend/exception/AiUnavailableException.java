package com.pm.course.backend.exception;

/** AI is not configured on this server, so AI features are off. Answered with 503 {@code AI_UNAVAILABLE}. */
public class AiUnavailableException extends RuntimeException {

	public static final String CODE = "AI_UNAVAILABLE";

	public AiUnavailableException() {
		super("AI features are not available right now");
	}

}
