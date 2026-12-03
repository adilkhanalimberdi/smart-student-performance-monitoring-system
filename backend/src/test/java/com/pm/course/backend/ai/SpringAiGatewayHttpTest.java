package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiBusyException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The real Spring AI client against a local OpenAI-compatible endpoint: proves the base URL, the key header and the
 * model reach the provider the way Gemini's and OpenRouter's compatible endpoints expect.
 */
class SpringAiGatewayHttpTest {

	private static final String ANSWER = """
			{"id":"c1","object":"chat.completion","created":1,"model":"test-model",
			 "choices":[{"index":0,"message":{"role":"assistant","content":"Absences drive the risk."},"finish_reason":"stop"}],
			 "usage":{"prompt_tokens":5,"completion_tokens":5,"total_tokens":10}}""";

	private HttpServer server;
	private final AtomicReference<String> path = new AtomicReference<>();
	private final AtomicReference<String> authorization = new AtomicReference<>();
	private final AtomicReference<String> body = new AtomicReference<>();
	private volatile int status = 200;

	@BeforeEach
	void startServer() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/", exchange -> {
			path.set(exchange.getRequestURI().getPath());
			authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
			body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
			byte[] response = (status == 200 ? ANSWER : "{\"error\":{\"message\":\"slow down\"}}").getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", "application/json");
			exchange.sendResponseHeaders(status, response.length);
			exchange.getResponseBody().write(response);
			exchange.close();
		});
		server.start();
	}

	@AfterEach
	void stopServer() {
		server.stop(0);
	}

	private SpringAiGateway gateway() {
		String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta/openai";
		return new SpringAiGateway(new AiProperties("test-key", baseUrl, "test-model", "insight-model", true, true, Duration.ofSeconds(5), 100, null, null, null));
	}

	@Test
	void sendsTheKeyAndModelToTheCompatibleEndpoint() {
		String answer = gateway().complete(AiGateway.AiRequest.single(AiGateway.Purpose.INSIGHT, "system text", "user text", 100)).text();

		assertThat(answer).isEqualTo("Absences drive the risk.");
		assertThat(path.get()).isEqualTo("/v1beta/openai/chat/completions");
		assertThat(authorization.get()).isEqualTo("Bearer test-key");
		assertThat(body.get()).contains("\"model\":\"insight-model\"").contains("system text").contains("user text");
	}

	@Test
	void aRateLimitFromTheProviderIsBusy() {
		status = 429;

		assertThatThrownBy(() -> gateway().complete(AiGateway.AiRequest.single(AiGateway.Purpose.CHAT, "s", "u", 100)))
				.isInstanceOf(AiBusyException.class);
	}

}
