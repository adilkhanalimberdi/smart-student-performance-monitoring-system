package com.pm.course.backend.exception;

import lombok.Getter;

import java.time.Duration;
import java.util.Objects;

/**
 * The AI provider's rate limit or our own AI executor is full (D3, D22). Answered with 503 {@code AI_BUSY} and a
 * retry hint; never an error page.
 */
@Getter
public class AiBusyException extends RuntimeException {

	public static final String CODE = "AI_BUSY";

	private final Duration retryAfter;

	public AiBusyException(Duration retryAfter) {
		super("The AI service is busy. Please try again in a minute.");
		this.retryAfter = Objects.requireNonNull(retryAfter, "retryAfter");
	}

}
