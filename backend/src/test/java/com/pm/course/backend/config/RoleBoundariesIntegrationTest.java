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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * US2, US3 over HTTP: a role is refused another role's API, and a deactivated staff account cannot sign in with
 * its correct password.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test")
@Testcontainers
class RoleBoundariesIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	private static final String PASSWORD = "Correct-horse-42";

	@Value("${local.server.port}")
	private int port;

	@Autowired private UserRepository users;
	@Autowired private JwtService jwtService;
	@Autowired private PasswordEncoder passwordEncoder;

	private final String tag = UUID.randomUUID().toString().substring(0, 8);

	private User user(UserRole role, boolean isActive) {
		return users.save(User.builder().username(role.name().toLowerCase() + "-" + tag).fullName(role.name())
				.password(passwordEncoder.encode(PASSWORD)).role(role).isActive(isActive).build());
	}

	private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
		try (HttpClient client = HttpClient.newHttpClient()) {
			return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
		}
	}

	private HttpRequest.Builder request(String path) {
		return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path));
	}

	@Test
	void aStudentCallingAnAdminEndpointGets403AndNoData() throws Exception {
		String token = jwtService.generateToken(user(UserRole.STUDENT, true));

		HttpResponse<String> response = send(request("/admin/overview").header("Authorization", "Bearer " + token).GET());

		assertThat(response.statusCode()).isEqualTo(403);
		assertThat(response.body()).doesNotContain("activeAccountsCount");
	}

	@Test
	void aDeactivatedStaffAccountCannotSignInWithItsPassword() throws Exception {
		User advisor = user(UserRole.ADVISOR, false);
		String body = "{\"username\":\"" + advisor.getUsername() + "\",\"password\":\"" + PASSWORD + "\"}";

		HttpResponse<String> response = send(request("/auth/login").header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(body)));

		assertThat(response.statusCode()).isEqualTo(401);
		assertThat(response.body()).doesNotContain("accessToken");
	}

}
