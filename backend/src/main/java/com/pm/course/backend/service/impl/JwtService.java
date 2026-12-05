package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;

@Service
public class JwtService {

	// The account a token was issued to: a new account under the same username does not inherit older tokens
	private static final String USER_ID_CLAIM = "userId";

	@Value("${app.jwt.secret-key}")
	private String secretKey;

	@Value("${app.jwt.expiration.access-minutes}")
	private int accessExpirationMinutes;

	private SecretKey getSigningKey() {
		byte[] keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
		return Keys.hmacShaKeyFor(keyBytes);
	}

	public String generateToken(User user) {
		Instant issuedAt = Instant.now();
		Instant expiration = issuedAt.plus(accessExpirationMinutes, ChronoUnit.MINUTES);

		return Jwts.builder()
				.signWith(getSigningKey())
				.subject(user.getUsername())
				.issuedAt(Date.from(issuedAt))
				.expiration(Date.from(expiration))
				.claim("role", user.getRole().name())
				.claim("fullName", user.getFullName())
				.claim(USER_ID_CLAIM, user.getId().toString())
				.compact();
	}

	public boolean isTokenValid(String token, String subject) {
		Claims claims = extractClaims(token);
		return !isTokenExpired(claims) && claims.getSubject().equals(subject);
	}

	/**
	 * Valid for this username and this account. A student who deleted their account and signed in with SDU again
	 * gets a new account under the same username; tokens of the old one must not work for it. Tokens issued before
	 * the claim existed carry no account and are judged by the username alone until they expire.
	 */
	public boolean isTokenValid(String token, String subject, UUID userId) {
		Claims claims = extractClaims(token);
		String tokenUserId = claims.get(USER_ID_CLAIM, String.class);
		return isTokenValid(token, subject) && (tokenUserId == null || tokenUserId.equals(userId.toString()));
	}

	public String extractSubject(String token) {
		return extractClaims(token).getSubject();
	}

	public boolean isTokenExpired(Claims claims) {
		return claims.getExpiration().toInstant().isBefore(Instant.now());
	}

	public Claims extractClaims(String token) {
		return Jwts.parser()
				.verifyWith(getSigningKey())
				.build()
				.parseSignedClaims(token)
				.getPayload();
	}

}
