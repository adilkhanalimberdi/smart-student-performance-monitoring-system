package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/auth")
public class AuthController {

	private final AuthService authService;

	@PostMapping("/login")
	public ResponseEntity<ApiResponse<AuthResponse>> login(@RequestBody @Valid LoginRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(authService.login(request)));
	}

	@PostMapping("/register")
	public ResponseEntity<ApiResponse<AuthResponse>> register(@RequestBody @Valid RegisterRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(authService.register(request)));
	}

	@PostMapping("/refresh")
	public ResponseEntity<ApiResponse<AuthResponse>> refresh(@RequestBody @Valid RefreshRequest request) {
		return ResponseEntity
				.ok(ApiResponse.success(authService.refresh(request)));
	}

}
