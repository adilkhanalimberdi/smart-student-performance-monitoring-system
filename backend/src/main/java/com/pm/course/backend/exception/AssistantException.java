package com.pm.course.backend.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * A question the assistant cannot take now (D21 codes): {@code AI_CONSENT_REQUIRED} (409), {@code CONVERSATION_BUSY}
 * (409) or {@code AI_LIMIT_REACHED} (429).
 */
@Getter
public class AssistantException extends RuntimeException {

	public static final String CONSENT_REQUIRED = "AI_CONSENT_REQUIRED";
	public static final String CONVERSATION_BUSY = "CONVERSATION_BUSY";
	public static final String LIMIT_REACHED = "AI_LIMIT_REACHED";

	private final HttpStatus status;
	private final String code;

	public AssistantException(HttpStatus status, String code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

}
