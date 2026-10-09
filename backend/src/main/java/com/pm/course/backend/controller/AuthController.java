package com.pm.course.backend.controller;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.request.SduLoginCodeRequest;
import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.service.AuthService;
import com.pm.course.backend.service.SduAuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequiredArgsConstructor
@RequestMapping("/auth")
public class AuthController {

	static final String SDU_ATTEMPT_COOKIE = "sdu_attempt";

	private final AuthService authService;
	private final SduAuthService sduAuthService;
	private final SduProperties sduProperties;

	@PostMapping("/login")
	public ResponseEntity<ApiResponse<AuthResponse>> login(@RequestBody @Valid LoginRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(authService.login(request)));
	}

	@PostMapping("/refresh")
	public ResponseEntity<ApiResponse<AuthResponse>> refresh(@RequestBody @Valid RefreshRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(authService.refresh(request)));
	}

	/**
	 * Starts "Sign in with SDU": the browser is sent to SDU Platform and the attempt is bound to it by a cookie.
	 */
	@GetMapping("/sdu/authorize")
	public ResponseEntity<Void> authorizeWithSdu(HttpServletRequest request) {
		SduAuthService.AuthorizationStart start = sduAuthService.startAuthorization();
		return ResponseEntity.status(HttpStatus.FOUND)
				.header(HttpHeaders.LOCATION, start.authorizeUrl())
				.header(HttpHeaders.SET_COOKIE, attemptCookie(request, start.browserBinding(), sduProperties.attemptTtl()).toString())
				.header(HttpHeaders.CACHE_CONTROL, "no-store")
				.build();
	}

	/**
	 * The exact redirect_uri registered with SDU Platform.
	 */
	@GetMapping("/sdu/callback")
	public ResponseEntity<Void> sduCallback(
			@RequestParam(required = false) String state,
			@RequestParam(required = false) String code,
			@RequestParam(required = false) String error,
			@CookieValue(name = SDU_ATTEMPT_COOKIE, required = false) String browserBinding,
			HttpServletRequest request
	) {
		String redirect = sduAuthService.handleCallback(state, code, error, browserBinding);
		return ResponseEntity.status(HttpStatus.FOUND)
				.header(HttpHeaders.LOCATION, redirect)
				.header(HttpHeaders.SET_COOKIE, attemptCookie(request, "", Duration.ZERO).toString())
				.header(HttpHeaders.CACHE_CONTROL, "no-store")
				.header("Referrer-Policy", "no-referrer")
				.build();
	}

	@PostMapping("/sdu/exchange")
	public ResponseEntity<ApiResponse<AuthResponse>> exchangeSduLoginCode(@RequestBody @Valid SduLoginCodeRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(sduAuthService.exchangeLoginCode(request.code())));
	}

	private ResponseCookie attemptCookie(HttpServletRequest request, String value, Duration maxAge) {
		return ResponseCookie.from(SDU_ATTEMPT_COOKIE, value)
				.httpOnly(true)
				.secure(sduProperties.secureCookie())
				// Lax: the cookie must come back on the top-level redirect from SDU Platform
				.sameSite("Lax")
				.path(request.getContextPath() + "/auth/sdu")
				.maxAge(maxAge)
				.build();
	}

}
