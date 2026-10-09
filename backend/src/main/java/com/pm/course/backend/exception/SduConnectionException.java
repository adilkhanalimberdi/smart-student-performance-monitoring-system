package com.pm.course.backend.exception;

import lombok.Getter;
import org.springframework.http.HttpStatus;

/**
 * A request that cannot be served because of the student's SDU connection state, e.g. not connected,
 * expired token, or a sync that is already running.
 */
@Getter
public class SduConnectionException extends RuntimeException {

	private final HttpStatus status;
	private final String code;

	public SduConnectionException(HttpStatus status, String code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

}
