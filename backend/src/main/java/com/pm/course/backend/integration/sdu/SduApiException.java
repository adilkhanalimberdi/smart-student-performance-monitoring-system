package com.pm.course.backend.integration.sdu;

import lombok.Getter;

/**
 * A failed call to SDU Platform, classified by what the caller has to do about it.
 */
@Getter
public class SduApiException extends RuntimeException {

	public enum Reason {
		/** 401: token missing, expired or revoked. The student has to connect again. */
		UNAUTHORIZED,
		/** 403: scope missing or account blocked. Never retried with broader scopes. */
		FORBIDDEN,
		/** 409 sdu_reconnect_required / sdu_2fa_required: the student has to go through Connect SDU again. */
		RECONNECT_REQUIRED,
		/** 404: the course is not in the student's curriculum. */
		NOT_FOUND,
		/** 400/422: invalid request parameters. */
		INVALID_REQUEST,
		/** OAuth protocol error from the token endpoint, e.g. invalid_grant. */
		OAUTH_ERROR,
		/** 429/502/504, other 5xx or a network failure. */
		UPSTREAM
	}

	private final Reason reason;
	private final int status;
	private final String code;

	public SduApiException(Reason reason, int status, String code, String message) {
		super(message);
		this.reason = reason;
		this.status = status;
		this.code = code;
	}

	public SduApiException(Reason reason, int status, String code, String message, Throwable cause) {
		super(message, cause);
		this.reason = reason;
		this.status = status;
		this.code = code;
	}

}
