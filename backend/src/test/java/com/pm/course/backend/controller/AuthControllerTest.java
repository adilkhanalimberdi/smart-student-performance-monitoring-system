package com.pm.course.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.exception.GlobalExceptionHandler;
import com.pm.course.backend.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

	@Mock
	private AuthService authService;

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
	void register_success_returnsOk() throws Exception {
		RegisterRequest request = new RegisterRequest("newjohn", "newjohn@example.com", "pass12345", "New John");
		AuthResponse response = new AuthResponse("access-token-abc", "refresh-token-abc");

		when(authService.register(any(RegisterRequest.class))).thenReturn(response);

		mockMvc.perform(post("/auth/register")
						.contentType(MediaType.APPLICATION_JSON)
						.content(objectMapper.writeValueAsString(request)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.accessToken").value("access-token-abc"))
				.andExpect(jsonPath("$.data.refreshToken").value("refresh-token-abc"));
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
