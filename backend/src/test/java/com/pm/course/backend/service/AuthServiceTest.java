package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.exception.LoginBlockedException;
import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.impl.AuthServiceImpl;
import com.pm.course.backend.service.impl.JwtService;
import com.pm.course.backend.service.impl.LoginAttemptService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.InternalAuthenticationServiceException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

	@Mock
	private AuthenticationManager authenticationManager;

	@Mock
	private JwtService jwtService;

	@Mock
	private UserService userService;

	@Mock
	private RefreshTokenService refreshTokenService;

	@Mock
	private LoginAttemptService loginAttemptService;

	@InjectMocks
	private AuthServiceImpl authService;

	private User user;

	@BeforeEach
	void setUp() {
		user = User.builder()
				.id(UUID.randomUUID())
				.username("testuser")
				.email("test@example.com")
				.fullName("Test User")
				.password("encoded_pass")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();
	}

	@Test
	void login_success_returnsAuthResponse() {
		LoginRequest request = new LoginRequest("testuser", "password123");
		RefreshToken refreshToken = RefreshToken.builder()
				.token("mock-refresh-token")
				.user(user)
				.issuedAt(Instant.now())
				.expiration(Instant.now().plusSeconds(3600))
				.build();

		when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(null);
		when(userService.getByUsername("testuser")).thenReturn(user);
		when(jwtService.generateToken(user)).thenReturn("mock-access-token");
		when(refreshTokenService.generate(user)).thenReturn(refreshToken);

		AuthResponse response = authService.login(request);

		assertThat(response).isNotNull();
		assertThat(response.accessToken()).isEqualTo("mock-access-token");
		assertThat(response.refreshToken()).isEqualTo("mock-refresh-token");
		verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
		verify(loginAttemptService).beginAttempt("testuser");
		verify(loginAttemptService).recordSuccess("testuser");
		verify(loginAttemptService, never()).recordFailure(any());
	}

	@Test
	void login_invalidCredentials_throwsException() {
		LoginRequest request = new LoginRequest("testuser", "wrongpassword");

		when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
				.thenThrow(new BadCredentialsException("Bad credentials"));

		assertThatThrownBy(() -> authService.login(request))
				.isInstanceOf(BadCredentialsException.class)
				.hasMessage("Bad credentials");

		verify(jwtService, never()).generateToken(any());
		verify(loginAttemptService).recordFailure("testuser");
		verify(loginAttemptService, never()).recordSuccess(any());
	}

	@Test
	void login_userLookupFails_doesNotCountAsAFailedAttempt() {
		LoginRequest request = new LoginRequest("testuser", "password123");
		when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
				.thenThrow(new InternalAuthenticationServiceException("database is down"));

		assertThatThrownBy(() -> authService.login(request))
				.isInstanceOf(InternalAuthenticationServiceException.class);

		verify(loginAttemptService).cancelAttempt("testuser");
		verify(loginAttemptService, never()).recordFailure(any());
	}

	@Test
	void login_lockedUsername_isRefusedWithoutCheckingThePassword() {
		LoginRequest request = new LoginRequest("testuser", "password123");
		doThrow(new LoginBlockedException(LoginBlockedException.ACCOUNT_LOCKED, Duration.ofMinutes(15)))
				.when(loginAttemptService).beginAttempt("testuser");

		assertThatThrownBy(() -> authService.login(request))
				.isInstanceOf(LoginBlockedException.class);

		verify(authenticationManager, never()).authenticate(any());
		verify(loginAttemptService, never()).recordFailure(any());
	}

	@Test
	void refresh_success_returnsNewTokens() {
		RefreshRequest request = new RefreshRequest("old-refresh-token");
		RefreshToken rotatedToken = RefreshToken.builder()
				.token("rotated-refresh-token")
				.user(user)
				.build();

		when(refreshTokenService.validateAndRotate("old-refresh-token")).thenReturn(rotatedToken);
		when(jwtService.generateToken(user)).thenReturn("new-access-token");

		AuthResponse response = authService.refresh(request);

		assertThat(response.accessToken()).isEqualTo("new-access-token");
		assertThat(response.refreshToken()).isEqualTo("rotated-refresh-token");
		verify(refreshTokenService).validateAndRotate("old-refresh-token");
	}

}
