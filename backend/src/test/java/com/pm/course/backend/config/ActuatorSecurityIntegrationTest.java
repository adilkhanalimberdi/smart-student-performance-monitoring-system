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

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * The deploy probe calls the health check without a token, so it must be open and say nothing more than UP;
 * every other actuator endpoint stays closed.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test")
@Testcontainers
class ActuatorSecurityIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	private final HttpClient httpClient = HttpClient.newHttpClient();

	@Value("${local.server.port}")
	private int port;

	@Autowired
	private UserRepository userRepository;
	@Autowired
	private JwtService jwtService;

	private HttpRequest.Builder request(String path) {
		return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path));
	}

	private HttpResponse<String> get(String path) throws IOException, InterruptedException {
		return httpClient.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void healthIsAnonymousAndShowsOnlyTheStatus() throws Exception {
		HttpResponse<String> response = get("/actuator/health");

		assertThat(response.statusCode()).isEqualTo(200);
		assertThat(response.body()).contains("\"status\":\"UP\"").doesNotContain("components", "db", "diskSpace");
	}

	@Test
	void healthAnswersHeadRequestsOfUptimeMonitors() throws Exception {
		HttpRequest head = request("/actuator/health").method("HEAD", HttpRequest.BodyPublishers.noBody()).build();

		assertThat(httpClient.send(head, HttpResponse.BodyHandlers.discarding()).statusCode()).isEqualTo(200);
	}

	@Test
	void otherActuatorEndpointsAreRefusedEvenWithAToken() throws Exception {
		User student = userRepository.save(User.builder()
				.username("student-" + UUID.randomUUID())
				.fullName("Test Student")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build());
		String token = jwtService.generateToken(student);

		for (String path : new String[]{"/actuator", "/actuator/health/db"}) {
			HttpRequest withToken = request(path).header("Authorization", "Bearer " + token).GET().build();
			assertThat(httpClient.send(withToken, HttpResponse.BodyHandlers.ofString()).statusCode())
					.as(path).isEqualTo(403);
		}
	}

	@Test
	void otherActuatorEndpointsNeedAToken() throws Exception {
		assertThat(get("/actuator").statusCode()).isEqualTo(401);
		assertThat(get("/actuator/env").statusCode()).isEqualTo(401);
		assertThat(get("/actuator/info").statusCode()).isEqualTo(401);
		assertThat(get("/actuator/health/db").statusCode()).isEqualTo(401);
	}

}
