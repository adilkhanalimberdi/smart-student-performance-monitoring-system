package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.repository.RefreshTokenRepository;
import com.pm.course.backend.service.RefreshTokenService;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RefreshTokenServiceImpl implements RefreshTokenService {

	@Value("${app.jwt.expiration.refresh-minutes}")
	private int refreshExpirationMinutes;

	private final RefreshTokenRepository refreshTokenRepository;

	@Override
	@Transactional(rollbackFor = Exception.class)
	public RefreshToken generate(User user) {
		refreshTokenRepository.deleteByUser(user);

		String token = UUID.randomUUID().toString();
		Instant issuedAt = Instant.now();
		Instant expiration = issuedAt.plus(refreshExpirationMinutes, ChronoUnit.MINUTES);

		RefreshToken refreshToken = RefreshToken.builder()
					.token(token)
					.user(user)
					.issuedAt(issuedAt)
					.expiration(expiration)
					.build();

		return refreshTokenRepository.save(refreshToken);
	}

	@Override
	@Transactional(rollbackFor = Exception.class)
	public RefreshToken validateAndRotate(String refreshToken) {
		RefreshToken token = refreshTokenRepository.findByToken(refreshToken)
				.orElseThrow(() -> new IllegalArgumentException("Invalid refresh token"));

		if (token.getExpiration().isBefore(Instant.now())) {
			refreshTokenRepository.delete(token);
			throw new JwtException("Refresh token has expired");
		}

		token.setToken(UUID.randomUUID().toString());
		token.setExpiration(Instant.now().plus(7, ChronoUnit.DAYS));

		return refreshTokenRepository.save(token);
	}

}
