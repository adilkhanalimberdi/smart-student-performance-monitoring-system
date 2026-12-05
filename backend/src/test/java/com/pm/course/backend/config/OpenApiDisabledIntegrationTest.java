package com.pm.course.backend.config;

import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.UserRepository;
import com.pm.course.backend.service.impl.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static com.pm.course.backend.config.OpenApiEnabledIntegrationTest.get;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * US1, D17: without API_DOCS_ENABLED nothing is served, also under the dev profile (the default one), so a deployment
 * that misses its profile does not publish the API description; its paths need a token like any other.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test,dev")
@Testcontainers
class OpenApiDisabledIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	@Value("${local.server.port}")
	private int port;

	@Autowired private UserRepository users;
	@Autowired private JwtService jwtService;

	@Test
	void anonymousRequestsAreRefused() throws Exception {
		assertThat(get(port, "/v3/api-docs", null).statusCode()).isEqualTo(401);
		assertThat(get(port, "/swagger-ui.html", null).statusCode()).isEqualTo(401);
	}

	@Test
	void signedInUsersFindNothingEither() throws Exception {
		User admin = users.save(User.builder().username("docs-" + UUID.randomUUID()).fullName("Admin")
				.role(UserRole.ADMIN).isActive(true).build());
		String token = jwtService.generateToken(admin);

		assertThat(get(port, "/v3/api-docs", token).statusCode()).isEqualTo(404);
		assertThat(get(port, "/swagger-ui.html", token).statusCode()).isEqualTo(404);
	}

}
