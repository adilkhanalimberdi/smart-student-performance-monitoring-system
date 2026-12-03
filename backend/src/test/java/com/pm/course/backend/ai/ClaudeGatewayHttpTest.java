package com.pm.course.backend.ai;

import com.pm.course.backend.ai.AiGateway.AiRequest;
import com.pm.course.backend.ai.AiGateway.Purpose;
import com.pm.course.backend.ai.AiGateway.Role;
import com.pm.course.backend.ai.AiGateway.Turn;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The real Anthropic SDK against a local endpoint that streams the way Anthropic does. */
class ClaudeGatewayHttpTest {

	private HttpServer server;
	private final AtomicReference<String> path = new AtomicReference<>();
	private final AtomicReference<String> key = new AtomicReference<>();
	private final AtomicReference<String> beta = new AtomicReference<>();
	private final AtomicReference<String> body = new AtomicReference<>();
	private volatile int status = 200;
	private volatile String response = answer("end_turn", "Absences in Physics ", "drive the risk.");

	private static String event(String type, String data) {
		return "event: " + type + "\ndata: " + data + "\n\n";
	}

	private static String answer(String stopReason, String... parts) {
		StringBuilder stream = new StringBuilder(event("message_start", """
				{"type":"message_start","message":{"id":"msg_1","type":"message","role":"assistant","model":"claude-opus-5-5","content":[],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":10,"cache_read_input_tokens":900,"cache_creation_input_tokens":0,"output_tokens":1}}}"""));
		stream.append(event("content_block_start", "{\"type\":\"content_block_start\",\"index\":0,\"content_block\":{\"type\":\"text\",\"text\":\"\"}}"));
		for (String part : parts) {
			stream.append(event("content_block_delta",
					"{\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":\"" + part + "\"}}"));
		}
		stream.append(event("content_block_stop", "{\"type\":\"content_block_stop\",\"index\":0}"));
		stream.append(event("message_delta", "{\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"" + stopReason
				+ "\",\"stop_sequence\":null},\"usage\":{\"output_tokens\":42}}"));
		return stream.append(event("message_stop", "{\"type\":\"message_stop\"}")).toString();
	}

	@BeforeEach
	void startServer() throws IOException {
		server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
		server.createContext("/", exchange -> {
			path.set(exchange.getRequestURI().getPath());
			key.set(exchange.getRequestHeaders().getFirst("Authorization"));
			beta.set(String.join(",", exchange.getRequestHeaders().getOrDefault("anthropic-beta", List.of())));
			body.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
			byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
			exchange.getResponseHeaders().add("Content-Type", status == 200 ? "text/event-stream" : "application/json");
			exchange.sendResponseHeaders(status, bytes.length);
			exchange.getResponseBody().write(bytes);
			exchange.close();
		});
		server.start();
	}

	@AfterEach
	void stopServer() {
		server.stop(0);
	}

	private ClaudeGateway gateway(String model) {
		return new ClaudeGateway(new AiProperties.Claude("test-key", model, "low", "medium", 16_000, Duration.ofSeconds(5),
				"http://127.0.0.1:" + server.getAddress().getPort()));
	}

	private static final AiRequest CHAT = new AiRequest(Purpose.CHAT, "instructions and data",
			List.of(new Turn(Role.USER, "first question"), new Turn(Role.ASSISTANT, "first answer"), new Turn(Role.USER, "second question")), 100);

	@Test
	void streamsTheAnswerAndReportsWhatItCost() {
		List<String> seen = new ArrayList<>();

		AiGateway.AiAnswer answer = gateway("claude-opus-5-5").complete(CHAT, seen::add);

		assertThat(answer.text()).isEqualTo("Absences in Physics drive the risk.");
		assertThat(seen).containsExactly("Absences in Physics ", "Absences in Physics drive the risk.");
		assertThat(answer.model()).isEqualTo("claude-opus-5-5");
		assertThat(answer.inputTokens()).as("cached tokens are read too").isEqualTo(910);
		assertThat(answer.outputTokens()).isEqualTo(42);
	}

	@Test
	void sendsTheConversationAsTurnsWithACachedSystemPromptAndLowEffort() {
		gateway("claude-opus-5-5").complete(CHAT);

		assertThat(path.get()).isEqualTo("/v1/messages");
		// The SDK sends API keys as a bearer token since 3.0
		assertThat(key.get()).isEqualTo("Bearer test-key");
		assertThat(body.get()).contains("\"model\":\"claude-opus-5-5\"", "\"effort\":\"low\"", "\"stream\":true",
				"instructions and data", "cache_control", "first question", "first answer", "second question", "\"fallbacks\":\"default\"");
		assertThat(body.get()).doesNotContain("temperature", "budget_tokens");
		assertThat(beta.get()).contains("server-side-fallback-2026-07-01");
	}

	@Test
	void anInsightThinksMoreAndHaikuHasNoServerSideFallback() {
		gateway("claude-haiku-5-5").complete(AiRequest.single(Purpose.INSIGHT, "s", "u", 100));

		assertThat(body.get()).contains("\"effort\":\"medium\"").doesNotContain("fallbacks");
		assertThat(beta.get()).doesNotContain("server-side-fallback");
	}

	@Test
	void aRefusalOrACutOffAnswerIsNotAnAnswer() {
		response = answer("refusal", "I can");
		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo(AiProviderException.REFUSED));

		response = answer("max_tokens", "Absences in");
		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("truncated"));
	}

	@Test
	void limitsAreBusyAndAWrongKeyIsUnauthorized() {
		status = 529;
		response = "{\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"busy\"}}";
		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT)).isInstanceOf(AiBusyException.class);

		status = 401;
		response = "{\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"bad key\"}}";
		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("unauthorized"));
	}

	@Test
	void aStreamThatEndsTooEarlyIsAnOutageTheFallbackCanAnswer() {
		response = answer("end_turn", "Absences").split("event: message_stop")[0];

		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("provider_error"));
	}

	@Test
	void anErrorInTheMiddleOfTheStreamIsNotAnAnswer() {
		response = answer("end_turn", "Absences").split("event: content_block_stop")[0]
				+ event("error", "{\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"busy\"}}");

		assertThatThrownBy(() -> gateway("claude-opus-5-5").complete(CHAT)).isInstanceOf(AiBusyException.class);
	}

}
