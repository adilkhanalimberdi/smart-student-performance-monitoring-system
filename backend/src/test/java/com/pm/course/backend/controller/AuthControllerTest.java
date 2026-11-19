package com.pm.course.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.exception.GlobalExceptionHandler;
import com.pm.course.backend.exception.LoginBlockedException;
import com.pm.course.backend.service.AuthService;
import com.pm.course.backend.service.SduAuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.Duration;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

	@Mock
	private AuthService authService;

	@Mock
	private SduAuthService sduAuthService;

	@InjectMocks
	private AuthController authController;

	private MockMvc mockMvc;
	private ObjectMapper objectMapper;

	@BeforeEach
	void setUp() {
		mockMvc = MockMvcBuilders.standaloneSetup(authController)
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
		objectMapper = new ObjectMapper();
	}

	@Test
	void login_success_returnsOk() throws Exception {
		LoginRequest request = new LoginRequest("john", "password123");
		AuthResponse response = new AuthResponse("access-token-xyz", "refresh-token-xyz");

		when(authService.login(any(LoginRequest.class))).thenReturn(response);

		mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.accessToken").value("access-token-xyz"))
				.andExpect(jsonPath("$.data.refreshToken").value("refresh-token-xyz"));
	}

	@Test
	void login_blocked_returns429WithErrorCode() throws Exception {
		when(authService.login(any(LoginRequest.class)))
				.thenThrow(new LoginBlockedException(LoginBlockedException.TOO_MANY_ATTEMPTS, Duration.ofSeconds(30)));

		mockMvc.perform(post("/auth/login")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(new LoginRequest("john", "guess"))))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().string("Retry-After", "30"))
				.andExpect(jsonPath("$.statusCode").value(429))
				.andExpect(jsonPath("$.code").value("TOO_MANY_ATTEMPTS"))
				.andExpect(jsonPath("$.details.retryAfterSeconds").value(30))
				.andExpect(jsonPath("$.message").value("Too many failed sign-in attempts. Try again in 1 minute."));
	}

	@Test
	void refresh_success_returnsOk() throws Exception {
		RefreshRequest request = new RefreshRequest("valid-refresh-token");
		AuthResponse response = new AuthResponse("new-access-token", "valid-refresh-token");

		when(authService.refresh(any(RefreshRequest.class))).thenReturn(response);

		mockMvc.perform(post("/auth/refresh")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.accessToken").value("new-access-token"))
				.andExpect(jsonPath("$.data.refreshToken").value("valid-refresh-token"));
	}

}
