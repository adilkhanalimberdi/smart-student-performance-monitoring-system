package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.impl.JwtService;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

	private JwtService jwtService;
	private User user;
	private final String secret = "cG93ZXJ0ZWxlcGhvbmVmcmVlaGVyZWNsZWFuYW55ZWl0aGVyMTIzNDU2Nzg=";

	@BeforeEach
	void setUp() {
		jwtService = new JwtService();
		ReflectionTestUtils.setField(jwtService, "secretKey", secret);
		ReflectionTestUtils.setField(jwtService, "accessExpirationMinutes", 15);

		user = User.builder()
				.id(UUID.randomUUID())
				.username("student_alex")
				.email("alex@example.com")
				.fullName("Alex Student")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();
	}

	@Test
	void generateToken_createsValidJwt() {
		String token = jwtService.generateToken(user);

		assertThat(token).isNotBlank();
		assertThat(jwtService.extractSubject(token)).isEqualTo("student_alex");
	}

	@Test
	void isTokenValid_withCorrectSubject_returnsTrue() {
		String token = jwtService.generateToken(user);

		boolean isValid = jwtService.isTokenValid(token, "student_alex");
		assertThat(isValid).isTrue();
	}

	@Test
	void isTokenValid_withWrongSubject_returnsFalse() {
		String token = jwtService.generateToken(user);

		boolean isValid = jwtService.isTokenValid(token, "other_user");
		assertThat(isValid).isFalse();
	}

	@Test
	void isTokenValid_forAnotherAccountUnderTheSameUsername_returnsFalse() {
		String token = jwtService.generateToken(user);

		assertThat(jwtService.isTokenValid(token, "student_alex", user.getId())).isTrue();
		assertThat(jwtService.isTokenValid(token, "student_alex", UUID.randomUUID())).isFalse();
	}

	@Test
	void extractClaims_containsRoleClaim() {
		String token = jwtService.generateToken(user);

		Claims claims = jwtService.extractClaims(token);
		assertThat(claims.get("role")).isEqualTo("STUDENT");
		assertThat(claims.get("fullName")).isEqualTo("Alex Student");
		assertThat(claims.getSubject()).isEqualTo("student_alex");
		assertThat(jwtService.isTokenExpired(claims)).isFalse();
	}

}
