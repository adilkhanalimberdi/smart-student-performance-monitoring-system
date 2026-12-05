package com.pm.course.backend.exception;

import com.pm.course.backend.dto.response.ErrorResponse;
import com.pm.course.backend.integration.sdu.SduApiException;
import io.jsonwebtoken.JwtException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

	@ExceptionHandler(MethodArgumentNotValidException.class)
	public ResponseEntity<ErrorResponse> handleValidationException(MethodArgumentNotValidException ex) {
		Map<String, String> errors = ex.getBindingResult().getFieldErrors().stream()
				.collect(HashMap::new, (map, error) -> map.put(error.getField(), error.getDefaultMessage()), HashMap::putAll);
		// Not the exception's message: it quotes the rejected value, such as a question to the assistant (D6)
		log.warn("Validation error: {}", errors);

		return ResponseEntity
				.status(HttpStatus.BAD_REQUEST)
				.body(new ErrorResponse(
						HttpStatus.BAD_REQUEST.value(),
						"Validation Exception",
						errors
				));
	}

	@ExceptionHandler(ResourceNotFoundException.class)
	public ResponseEntity<ErrorResponse> handleNotFoundException(ResourceNotFoundException ex) {
		log.warn("Resource not found: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.NOT_FOUND)
				.body(new ErrorResponse(
						HttpStatus.NOT_FOUND.value(),
						ex.getMessage()
				));
	}

	/** An address the API does not have. */
	@ExceptionHandler(NoResourceFoundException.class)
	public ResponseEntity<ErrorResponse> handleNoResourceFoundException(NoResourceFoundException ex) {
		return ResponseEntity
				.status(HttpStatus.NOT_FOUND)
				.body(new ErrorResponse(HttpStatus.NOT_FOUND.value(), "Not found"));
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	public ResponseEntity<ErrorResponse> handleMethodNotSupportedException(HttpRequestMethodNotSupportedException ex) {
		return ResponseEntity
				.status(HttpStatus.METHOD_NOT_ALLOWED)
				.body(new ErrorResponse(HttpStatus.METHOD_NOT_ALLOWED.value(), "Method not allowed"));
	}

	/** A body that is not valid JSON, or a missing parameter; the message may quote the body, so it is not logged. */
	@ExceptionHandler({HttpMessageNotReadableException.class, MissingServletRequestParameterException.class})
	public ResponseEntity<ErrorResponse> handleUnreadableRequest(Exception ex) {
		log.warn("Bad request: {}", ex.getClass().getSimpleName());
		return ResponseEntity
				.status(HttpStatus.BAD_REQUEST)
				.body(new ErrorResponse(HttpStatus.BAD_REQUEST.value(), "The request cannot be read"));
	}

	@ExceptionHandler(AccessDeniedException.class)
	public ResponseEntity<ErrorResponse> handleAccessDeniedException(AccessDeniedException ex) {
		log.warn("Access denied: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.FORBIDDEN)
				.body(new ErrorResponse(
						HttpStatus.FORBIDDEN.value(),
						ex.getMessage()
				));
	}

	@ExceptionHandler(AuthenticationException.class)
	public ResponseEntity<ErrorResponse> handleAuthenticationException(AuthenticationException ex) {
		log.warn("Authentication failed: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.UNAUTHORIZED)
				.body(new ErrorResponse(
						HttpStatus.UNAUTHORIZED.value(),
						ex.getMessage()
				));
	}

	@ExceptionHandler(LoginBlockedException.class)
	public ResponseEntity<ErrorResponse> handleLoginBlockedException(LoginBlockedException ex) {
		log.info("Password sign-in refused: {}", ex.getCode());
		long retryAfterSeconds = ex.retryAfterSeconds();
		return ResponseEntity
				.status(HttpStatus.TOO_MANY_REQUESTS)
				.header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds))
				.body(ErrorResponse.withCode(
						HttpStatus.TOO_MANY_REQUESTS.value(),
						ex.getMessage(),
						ex.getCode(),
						Map.of("retryAfterSeconds", retryAfterSeconds)
				));
	}

	@ExceptionHandler(AiUnavailableException.class)
	public ResponseEntity<ErrorResponse> handleAiUnavailableException(AiUnavailableException ex) {
		return ResponseEntity
				.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(ErrorResponse.withCode(HttpStatus.SERVICE_UNAVAILABLE.value(), ex.getMessage(), AiUnavailableException.CODE));
	}

	@ExceptionHandler(TelegramUnavailableException.class)
	public ResponseEntity<ErrorResponse> handleTelegramUnavailableException(TelegramUnavailableException ex) {
		return ResponseEntity
				.status(HttpStatus.SERVICE_UNAVAILABLE)
				.body(ErrorResponse.withCode(HttpStatus.SERVICE_UNAVAILABLE.value(), ex.getMessage(), TelegramUnavailableException.CODE));
	}

	@ExceptionHandler(AiBusyException.class)
	public ResponseEntity<ErrorResponse> handleAiBusyException(AiBusyException ex) {
		long retryAfterSeconds = Math.max(1, ex.getRetryAfter().toSeconds());
		return ResponseEntity
				.status(HttpStatus.SERVICE_UNAVAILABLE)
				.header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds))
				.body(ErrorResponse.withCode(HttpStatus.SERVICE_UNAVAILABLE.value(), ex.getMessage(), AiBusyException.CODE,
						Map.of("retryAfterSeconds", retryAfterSeconds)));
	}

	@ExceptionHandler(AssistantException.class)
	public ResponseEntity<ErrorResponse> handleAssistantException(AssistantException ex) {
		return ResponseEntity
				.status(ex.getStatus())
				.body(ErrorResponse.withCode(ex.getStatus().value(), ex.getMessage(), ex.getCode()));
	}

	@ExceptionHandler(InsightCooldownException.class)
	public ResponseEntity<ErrorResponse> handleInsightCooldownException(InsightCooldownException ex) {
		long retryAfterSeconds = Math.max(1, ex.getRetryAfter().toSeconds());
		return ResponseEntity
				.status(HttpStatus.TOO_MANY_REQUESTS)
				.header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds))
				.body(ErrorResponse.withCode(HttpStatus.TOO_MANY_REQUESTS.value(), ex.getMessage(), InsightCooldownException.CODE,
						Map.of("retryAfterSeconds", retryAfterSeconds)));
	}

	@ExceptionHandler(AiProviderException.class)
	public ResponseEntity<ErrorResponse> handleAiProviderException(AiProviderException ex) {
		// Already logged with its reason by the gateway
		return ResponseEntity
				.status(HttpStatus.BAD_GATEWAY)
				.body(ErrorResponse.withCode(HttpStatus.BAD_GATEWAY.value(), ex.getMessage(), AiProviderException.CODE));
	}

	@ExceptionHandler(JwtException.class)
	public ResponseEntity<ErrorResponse> handleJwtException(JwtException ex) {
		log.error("JWT Exception: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.UNAUTHORIZED)
				.body(new ErrorResponse(
						HttpStatus.UNAUTHORIZED.value(),
						ex.getMessage()
				));
	}

	@ExceptionHandler(SduConnectionException.class)
	public ResponseEntity<ErrorResponse> handleSduConnectionException(SduConnectionException ex) {
		log.info("SDU connection problem: {} ({})", ex.getMessage(), ex.getCode());
		return ResponseEntity
				.status(ex.getStatus())
				.body(ErrorResponse.withCode(
						ex.getStatus().value(),
						ex.getMessage(),
						ex.getCode()
				));
	}

	@ExceptionHandler(SduApiException.class)
	public ResponseEntity<ErrorResponse> handleSduApiException(SduApiException ex) {
		log.warn("SDU Platform error: {} ({})", ex.getMessage(), ex.getCode());
		return ResponseEntity
				.status(HttpStatus.BAD_GATEWAY)
				.body(ErrorResponse.withCode(
						HttpStatus.BAD_GATEWAY.value(),
						"SDU Platform is unavailable right now",
						ex.getCode()
				));
	}

	/** A query or path value of the wrong type (e.g. {@code advisorId=abc}) is the client's mistake, not a 500. */
	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	public ResponseEntity<ErrorResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
		log.warn("Bad request: parameter {} has an invalid value", ex.getName());
		return ResponseEntity
				.status(HttpStatus.BAD_REQUEST)
				.body(new ErrorResponse(
						HttpStatus.BAD_REQUEST.value(),
						"Invalid value for " + ex.getName()
				));
	}

	@ExceptionHandler(IllegalArgumentException.class)
	public ResponseEntity<ErrorResponse> handleIllegalArgumentException(IllegalArgumentException ex) {
		log.warn("Bad request: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.BAD_REQUEST)
				.body(new ErrorResponse(
						HttpStatus.BAD_REQUEST.value(),
						ex.getMessage()
				));
	}

	@ExceptionHandler(IllegalStateException.class)
	public ResponseEntity<ErrorResponse> handleIllegalStateException(IllegalStateException ex) {
		log.warn("Conflict: {}", ex.getMessage());
		return ResponseEntity
				.status(HttpStatus.CONFLICT)
				.body(new ErrorResponse(
						HttpStatus.CONFLICT.value(),
						ex.getMessage()
				));
	}

	@ExceptionHandler(Exception.class)
	public ResponseEntity<ErrorResponse> handleGenericException(Exception ex) {
		log.error("Unexpected error occurred: {}", ex.getMessage(), ex);
		return ResponseEntity
				.internalServerError()
				.body(new ErrorResponse(
						HttpStatus.INTERNAL_SERVER_ERROR.value(),
						"Internal Server Error"
				));
	}

}
