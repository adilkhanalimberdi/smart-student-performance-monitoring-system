package com.pm.course.backend.integration.telegram;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The few Bot API calls the notifications need. The token is part of every URL, so errors are logged by their status or
 * type only, never with the exception's message.
 */
@Slf4j
@Component
public class TelegramBotClient {

	/** What happened to one message. */
	public enum Delivery { SENT, BLOCKED, FAILED }

	private final RestClient restClient;

	@Autowired
	public TelegramBotClient(TelegramProperties properties) {
		this(properties, RestClient.builder().requestFactory(defaultRequestFactory()));
	}

	public TelegramBotClient(TelegramProperties properties, RestClient.Builder builder) {
		this.restClient = builder.baseUrl(properties.apiBaseUrl() + "/bot" + properties.botToken()).build();
	}

	private static JdkClientHttpRequestFactory defaultRequestFactory() {
		HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
		factory.setReadTimeout(Duration.ofSeconds(15));
		return factory;
	}

	/** The bot's @username, which the "Connect Telegram" link needs; empty when Telegram does not answer. */
	public Optional<String> fetchBotUsername() {
		try {
			BotApiAnswer<BotUser> answer = restClient.get().uri("/getMe").retrieve()
					.body(new ParameterizedTypeReference<BotApiAnswer<BotUser>>() { });
			return Optional.ofNullable(answer).map(BotApiAnswer::result).map(BotUser::username);
		} catch (RestClientException ex) {
			log.warn("Telegram getMe failed: {}", describe(ex));
			return Optional.empty();
		}
	}

	/** Points Telegram at our webhook, with the secret it must send back; only messages and block/unblock updates. */
	public boolean registerWebhook(String url, String secret) {
		try {
			restClient.post().uri("/setWebhook").contentType(MediaType.APPLICATION_JSON)
					.body(Map.of("url", url, "secret_token", secret, "allowed_updates", List.of("message", "my_chat_member")))
					.retrieve().toBodilessEntity();
			return true;
		} catch (RestClientException ex) {
			log.warn("Telegram setWebhook failed: {}", describe(ex));
			return false;
		}
	}

	/** Sends one HTML message; BLOCKED when the user blocked the bot or the chat is gone. */
	public Delivery sendMessage(long chatId, String html) {
		try {
			restClient.post().uri("/sendMessage").contentType(MediaType.APPLICATION_JSON)
					.body(Map.of("chat_id", chatId, "text", html, "parse_mode", "HTML",
							"link_preview_options", Map.of("is_disabled", true)))
					.retrieve().toBodilessEntity();
			return Delivery.SENT;
		} catch (RestClientResponseException ex) {
			// 403: blocked by the user; 400 "chat not found": the chat was deleted
			if (ex.getStatusCode().value() == HttpStatus.FORBIDDEN.value()
					|| (ex.getStatusCode().value() == HttpStatus.BAD_REQUEST.value() && ex.getResponseBodyAsString().contains("chat not found"))) {
				return Delivery.BLOCKED;
			}
			log.warn("Telegram sendMessage failed: {}", describe(ex));
			return Delivery.FAILED;
		} catch (RestClientException ex) {
			log.warn("Telegram sendMessage failed: {}", describe(ex));
			return Delivery.FAILED;
		}
	}

	private static String describe(RestClientException ex) {
		return ex instanceof RestClientResponseException response
				? "HTTP " + response.getStatusCode().value()
				: ex.getClass().getSimpleName();
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record BotApiAnswer<T>(boolean ok, T result) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record BotUser(String username) {
	}

}
