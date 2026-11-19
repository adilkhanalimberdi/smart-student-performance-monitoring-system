package com.pm.course.backend.dto.response;

import java.util.Map;

/**
 * The one error shape of the API.
 *
 * @param statusCode HTTP status
 * @param message    text that can be shown to the user
 * @param errors     validation errors per field, or null
 * @param code       machine-readable error code (e.g. {@code ACCOUNT_LOCKED}), or null
 * @param details    extra values that belong to the code (e.g. {@code retryAfterSeconds}), or null
 */
public record ErrorResponse(
		int statusCode,
		String message,
		Map<String, String> errors,
		String code,
		Map<String, Object> details
) {
	public ErrorResponse(int statusCode, String message) {
		this(statusCode, message, null, null, null);
	}

	public ErrorResponse(int statusCode, String message, Map<String, String> errors) {
		this(statusCode, message, errors, null, null);
	}

	public static ErrorResponse withCode(int statusCode, String message, String code) {
		return new ErrorResponse(statusCode, message, null, code, null);
	}

	public static ErrorResponse withCode(int statusCode, String message, String code, Map<String, Object> details) {
		return new ErrorResponse(statusCode, message, null, code, details);
	}
}
