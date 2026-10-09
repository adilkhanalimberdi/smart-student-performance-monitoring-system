package com.pm.course.backend.controller;

import com.pm.course.backend.dto.request.ChangePasswordRequest;
import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.mapper.UserMapper;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserController {

	private final UserService userService;
	private final UserMapper userMapper;

	@GetMapping("/me")
	@PreAuthorize("isAuthenticated()")
	public ResponseEntity<ApiResponse<UserResponse>> getCurrentUser(Authentication authentication) {
		User user = userService.getByUsername(authentication.getName());
		return ResponseEntity.ok(ApiResponse.success(userMapper.toResponse(user)));
	}

	@PostMapping("/me/password")
	@PreAuthorize("hasAnyRole('ADMIN', 'ADVISOR')")
	public ResponseEntity<ApiResponse<AuthResponse>> changePassword(
			Authentication authentication,
			@RequestBody @Valid ChangePasswordRequest request
	) {
		return ResponseEntity.ok(ApiResponse.success(userService.changePassword(authentication.getName(), request)));
	}

	@GetMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN')")
	public ResponseEntity<ApiResponse<UserResponse>> getById(@PathVariable UUID id) {
		UserResponse response = userService.getById(id);
		return ResponseEntity.ok(ApiResponse.success(response));
	}

}
