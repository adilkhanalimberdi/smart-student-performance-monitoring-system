package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.repository.RefreshTokenRepository;
import com.pm.course.backend.service.impl.RefreshTokenServiceImpl;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

	@Mock
	private RefreshTokenRepository refreshTokenRepository;

	@InjectMocks
	private RefreshTokenServiceImpl refreshTokenService;

	private User user;

	@BeforeEach
	void setUp() {
		ReflectionTestUtils.setField(refreshTokenService, "refreshExpirationMinutes", 60);
		user = User.builder()
				.id(UUID.randomUUID())
				.username("alice")
				.email("alice@example.com")
				.fullName("Alice User")
				.build();
	}

	@Test
	void generate_deletesExistingAndSavesNewToken() {
		when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

		RefreshToken token = refreshTokenService.generate(user);

		verify(refreshTokenRepository).deleteByUser(user);
		verify(refreshTokenRepository).save(any(RefreshToken.class));
		assertThat(token).isNotNull();
		assertThat(token.getUser()).isEqualTo(user);
		assertThat(token.getToken()).isNotBlank();
		assertThat(token.getExpiration()).isAfter(token.getIssuedAt());
	}

	@Test
	void validateAndRotate_tokenNotFound_throwsIllegalArgumentException() {
		when(refreshTokenRepository.findByToken("invalid-token")).thenReturn(Optional.empty());

		assertThatThrownBy(() -> refreshTokenService.validateAndRotate("invalid-token"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessage("Invalid refresh token");

		verify(refreshTokenRepository, never()).save(any());
	}

	@Test
	void validateAndRotate_tokenExpired_deletesAndThrowsJwtException() {
		RefreshToken expiredToken = RefreshToken.builder()
				.token("expired-token")
				.user(user)
				.issuedAt(Instant.now().minus(2, ChronoUnit.HOURS))
				.expiration(Instant.now().minus(1, ChronoUnit.HOURS))
				.build();

		when(refreshTokenRepository.findByToken("expired-token")).thenReturn(Optional.of(expiredToken));

		assertThatThrownBy(() -> refreshTokenService.validateAndRotate("expired-token"))
				.isInstanceOf(JwtException.class)
				.hasMessage("Refresh token has expired");

		verify(refreshTokenRepository).delete(expiredToken);
		verify(refreshTokenRepository, never()).save(any());
	}

	@Test
	void validateAndRotate_validToken_rotatesSuccessfully() {
		RefreshToken validToken = RefreshToken.builder()
				.token("valid-token")
				.user(user)
				.issuedAt(Instant.now())
				.expiration(Instant.now().plus(1, ChronoUnit.HOURS))
				.build();

		when(refreshTokenRepository.findByToken("valid-token")).thenReturn(Optional.of(validToken));
		when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(invocation -> invocation.getArgument(0));

		RefreshToken rotated = refreshTokenService.validateAndRotate("valid-token");

		assertThat(rotated.getToken()).isNotEqualTo("valid-token");
		assertThat(rotated.getExpiration()).isAfter(Instant.now().plus(6, ChronoUnit.DAYS));
		verify(refreshTokenRepository).save(validToken);
	}

}
