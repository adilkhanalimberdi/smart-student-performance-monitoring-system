package com.pm.course.backend.exception;

import lombok.Getter;

import java.time.Duration;

/** An advisor asked for a new insight about the same student too soon. Answered with 429 {@code INSIGHT_COOLDOWN}. */
@Getter
public class InsightCooldownException extends RuntimeException {

	public static final String CODE = "INSIGHT_COOLDOWN";

	private final Duration retryAfter;

	public InsightCooldownException(Duration retryAfter) {
		super("A new insight about this student was asked for a moment ago. Please try again later.");
		this.retryAfter = retryAfter.isNegative() ? Duration.ZERO : retryAfter;
	}

}
