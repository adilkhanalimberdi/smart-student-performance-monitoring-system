package com.pm.course.backend.config;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * US1: the API description and Swagger UI are served without a token where springdoc is enabled (dev), and not at all
 * by default, which is what production runs with (D17).
 */
class OpenApiIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	static HttpResponse<String> get(int port, String path) throws Exception {
		try (HttpClient client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).build()) {
			HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path)).GET().build();
			return client.send(request, HttpResponse.BodyHandlers.ofString());
		}
	}

	@Nested
	@Testcontainers
	@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
			"spring.profiles.active=test", "springdoc.api-docs.enabled=true", "springdoc.swagger-ui.enabled=true"})
	class WhenEnabled {

		@Value("${local.server.port}")
		private int port;

		@Test
		void theDescriptionListsTheEndpointsWithTheBearerScheme() throws Exception {
			HttpResponse<String> response = get(port, "/v3/api-docs");

			assertThat(response.statusCode()).isEqualTo(200);
			assertThat(response.body()).contains("\"title\":\"SSPMS API\"", "/student/account", "/advisor/students",
					"\"scheme\":\"bearer\"");
		}

		@Test
		void swaggerUiOpensWithoutAToken() throws Exception {
			HttpResponse<String> response = get(port, "/swagger-ui.html");

			assertThat(response.statusCode()).isEqualTo(200);
			assertThat(response.body()).containsIgnoringCase("swagger");
		}

	}

	@Nested
	@Testcontainers
	@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test")
	class ByDefault {

		@Value("${local.server.port}")
		private int port;

		@Test
		void nothingIsServed() throws Exception {
			assertThat(get(port, "/v3/api-docs").statusCode()).isEqualTo(404);
			assertThat(get(port, "/swagger-ui.html").statusCode()).isEqualTo(404);
		}

	}

}
