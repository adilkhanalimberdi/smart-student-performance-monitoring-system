package com.pm.course.backend.exception;

import lombok.Getter;

import java.time.Duration;

/**
 * A password sign-in that is refused before the password is checked, because the username is locked after
 * too many failed attempts or because too many sign-ins failed in the last minute.
 */
@Getter
public class LoginBlockedException extends RuntimeException {

	public static final String ACCOUNT_LOCKED = "ACCOUNT_LOCKED";
	public static final String TOO_MANY_ATTEMPTS = "TOO_MANY_ATTEMPTS";

	private final String code;
	private final Duration retryAfter;

	public LoginBlockedException(String code, Duration retryAfter) {
		super(messageFor(retryAfter));
		this.code = code;
		this.retryAfter = retryAfter;
	}

	/** Whole seconds until a new attempt is accepted, at least 1. */
	public long retryAfterSeconds() {
		return Math.max(1, (retryAfter.toMillis() + 999) / 1000);
	}

	// One text for every reason and every username, so the response does not tell whether the account exists
	private static String messageFor(Duration retryAfter) {
		long minutes = Math.max(1, (retryAfter.toSeconds() + 59) / 60);
		return "Too many failed sign-in attempts. Try again in " + minutes + (minutes == 1 ? " minute." : " minutes.");
	}

}
