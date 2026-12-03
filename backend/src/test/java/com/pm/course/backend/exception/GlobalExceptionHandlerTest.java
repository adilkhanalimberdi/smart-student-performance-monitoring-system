package com.pm.course.backend.exception;

import com.pm.course.backend.dto.response.ErrorResponse;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authorization.AuthorizationDeniedException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.lang.reflect.Method;
import java.time.Duration;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

	private GlobalExceptionHandler exceptionHandler;

	@BeforeEach
	void setUp() {
		exceptionHandler = new GlobalExceptionHandler();
	}

	@Test
	void handleValidationException_returns400WithFieldErrors() throws NoSuchMethodException {
		Method method = this.getClass().getDeclaredMethod("handleValidationException_returns400WithFieldErrors");
		MethodParameter parameter = new MethodParameter(method, -1);
		BeanPropertyBindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "target");
		bindingResult.addError(new FieldError("target", "username", "Username cannot be empty"));

		MethodArgumentNotValidException ex = new MethodArgumentNotValidException(parameter, bindingResult);

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleValidationException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(400);
		assertThat(response.getBody().message()).isEqualTo("Validation Exception");
		assertThat(response.getBody().errors()).isInstanceOf(Map.class);
		assertThat(((Map<?, ?>) response.getBody().errors()).get("username")).isEqualTo("Username cannot be empty");
	}

	@Test
	void handleNotFoundException_returns404() {
		ResourceNotFoundException ex = new ResourceNotFoundException("Course not found");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleNotFoundException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(404);
		assertThat(response.getBody().message()).isEqualTo("Course not found");
	}

	@Test
	void anUnknownAddressIs404NotAServerError() {
		ResponseEntity<ErrorResponse> response = exceptionHandler.handleNoResourceFoundException(
				new NoResourceFoundException(HttpMethod.GET, "/api/v1/nothing", "nothing"));

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
	}

	@Test
	void aWrongMethodIs405AndAnUnreadableRequestIs400() {
		assertThat(exceptionHandler.handleMethodNotSupportedException(new HttpRequestMethodNotSupportedException("POST")).getStatusCode())
				.isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
		assertThat(exceptionHandler.handleUnreadableRequest(new MissingServletRequestParameterException("lesson", "String")).getStatusCode())
				.isEqualTo(HttpStatus.BAD_REQUEST);
	}

	@Test
	void handleAuthorizationDeniedException_returns403() {
		AuthorizationDeniedException ex = new AuthorizationDeniedException("Access denied");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleAccessDeniedException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(403);
		assertThat(response.getBody().message()).isEqualTo("Access denied");
	}

	@Test
	void handleInvalidCredentialsException_returns401() {
		BadCredentialsException ex = new BadCredentialsException("Invalid password");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleAuthenticationException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(401);
		assertThat(response.getBody().message()).isEqualTo("Invalid password");
	}

	@Test
	void handleJwtException_returns401() {
		JwtException ex = new JwtException("Token expired");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleJwtException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(401);
		assertThat(response.getBody().message()).isEqualTo("Token expired");
	}

	@Test
	void handleSduConnectionException_putsCodeInCodeFieldAndKeepsMessage() {
		SduConnectionException ex = new SduConnectionException(HttpStatus.CONFLICT, "sync_in_progress", "A sync is already running");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleSduConnectionException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().code()).isEqualTo("sync_in_progress");
		assertThat(response.getBody().message()).isEqualTo("A sync is already running");
		// errors is for field validation only; the frontend joins its values into the shown message
		assertThat(response.getBody().errors()).isNull();
	}

	@Test
	void handleLoginBlockedException_returns429WithCodeAndRetryAfter() {
		LoginBlockedException ex = new LoginBlockedException(LoginBlockedException.ACCOUNT_LOCKED, Duration.ofSeconds(125));

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleLoginBlockedException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
		assertThat(response.getHeaders().getFirst("Retry-After")).isEqualTo("125");
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(429);
		assertThat(response.getBody().code()).isEqualTo("ACCOUNT_LOCKED");
		assertThat(response.getBody().details()).containsEntry("retryAfterSeconds", 125L);
		assertThat(response.getBody().message()).isEqualTo("Too many failed sign-in attempts. Try again in 3 minutes.");
	}

	@Test
	void handleGenericException_returns500() {
		Exception ex = new RuntimeException("Database down");

		ResponseEntity<ErrorResponse> response = exceptionHandler.handleGenericException(ex);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
		assertThat(response.getBody()).isNotNull();
		assertThat(response.getBody().statusCode()).isEqualTo(500);
		assertThat(response.getBody().message()).isEqualTo("Internal Server Error");
	}

}
