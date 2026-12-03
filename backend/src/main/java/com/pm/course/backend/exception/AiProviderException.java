package com.pm.course.backend.exception;

import lombok.Getter;

/**
 * The AI provider answered with an error, an unusable answer, or not in time. Logged with its code only, never
 * with the prompt or the answer (D6).
 *
 * <p>Codes: {@code timeout}, {@code unauthorized}, {@code provider_error}, {@code empty_answer}, {@code truncated},
 * {@code refused}, {@code invalid_answer}.
 */
@Getter
public class AiProviderException extends RuntimeException {

	public static final String CODE = "AI_ERROR";
	/** The model declined to answer; asking another provider would only get around that. */
	public static final String REFUSED = "refused";

	private final String reason;

	public AiProviderException(String reason) {
		super("The AI service could not answer");
		this.reason = reason;
	}

}
