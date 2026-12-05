package com.pm.course.backend.service.impl;

import com.pm.course.backend.integration.telegram.TelegramBotClient;
import com.pm.course.backend.integration.telegram.TelegramBotClient.Delivery;
import com.pm.course.backend.model.entity.AcademicAlert;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.repository.TelegramLinkRepository;
import com.pm.course.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.BooleanSupplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Telegram notifications (D35) over HTTP, with the Bot API replaced: connecting through the bot's /start link, the
 * webhook secret, alerts sent after they are saved, and the chat disconnected when the user stops or blocks the bot.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.profiles.active=test",
		"app.telegram.bot-token=test-token",
		"app.telegram.webhook-secret=test-secret",
		"app.telegram.webhook-url=https://spms.test/api/v1/telegram/webhook",
})
@Testcontainers
class TelegramIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	private static final Pattern START_CODE = Pattern.compile("\\?start=([A-Za-z0-9_-]+)");

	@Value("${local.server.port}")
	private int port;

	@MockitoBean private TelegramBotClient botClient;
	@Autowired private UserRepository users;
	@Autowired private TelegramLinkRepository links;
	@Autowired private AcademicAlertRepository alerts;
	@Autowired private JwtService jwtService;
	@Autowired private TransactionTemplate transactionTemplate;

	private User student;
	private String token;
	private long chatId;

	@BeforeEach
	void signIn() {
		when(botClient.fetchBotUsername()).thenReturn(Optional.of("sspms_test_bot"));
		when(botClient.sendMessage(anyLong(), anyString())).thenReturn(Delivery.SENT);
		String tag = UUID.randomUUID().toString().substring(0, 8);
		student = users.save(User.builder().username("tg-" + tag).fullName("Telegram Student").password("unused")
				.role(UserRole.STUDENT).isActive(true).build());
		token = jwtService.generateToken(student);
		chatId = ThreadLocalRandom.current().nextLong(1_000_000, 9_000_000);
	}

	private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
		try (HttpClient client = HttpClient.newHttpClient()) {
			return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
		}
	}

	private HttpRequest.Builder request(String path) {
		return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path));
	}

	private HttpResponse<String> webhook(String secret, String updateJson) throws Exception {
		HttpRequest.Builder request = request("/telegram/webhook").header("Content-Type", "application/json")
				.POST(HttpRequest.BodyPublishers.ofString(updateJson));
		if (secret != null) request.header("X-Telegram-Bot-Api-Secret-Token", secret);
		return send(request);
	}

	private static String message(long chatId, String text) {
		return "{\"update_id\":1,\"message\":{\"chat\":{\"id\":" + chatId + ",\"type\":\"private\"},\"text\":\"" + text + "\"}}";
	}

	private String startCode() throws Exception {
		HttpResponse<String> response = send(request("/users/me/telegram/link").header("Authorization", "Bearer " + token)
				.POST(HttpRequest.BodyPublishers.noBody()));
		assertThat(response.statusCode()).isEqualTo(200);
		assertThat(response.body()).contains("https://t.me/sspms_test_bot?start=");
		Matcher matcher = START_CODE.matcher(response.body());
		assertThat(matcher.find()).isTrue();
		return matcher.group(1);
	}

	private void connect() throws Exception {
		assertThat(webhook("test-secret", message(chatId, "/start " + startCode())).statusCode()).isEqualTo(200);
		assertThat(links.findById(student.getId()).orElseThrow().getChatId()).isEqualTo(chatId);
	}

	// The notifier runs after the commit on another thread
	private static void waitUntil(BooleanSupplier condition) throws InterruptedException {
		for (int i = 0; i < 50 && !condition.getAsBoolean(); i++) Thread.sleep(100);
		assertThat(condition.getAsBoolean()).isTrue();
	}

	private void raiseAlert(String title) {
		transactionTemplate.executeWithoutResult(status -> alerts.save(AcademicAlert.builder().userId(student.getId())
				.relatedStudentId(student.getId()).title(title).message("You have missed 20% of Law classes this term.")
				.alertType("ABSENCE_LIMIT").severity("WARNING").createdAt(Instant.now()).build()));
	}

	@Test
	void pressingStartInTheBotConnectsTheChatAndAnswersInIt() throws Exception {
		connect();

		verify(botClient).sendMessage(chatId, TelegramServiceImpl.CONNECTED);
		HttpResponse<String> status = send(request("/users/me/telegram").header("Authorization", "Bearer " + token).GET());
		assertThat(status.body()).contains("\"isAvailable\":true").contains("\"isConnected\":true");
		// Only the hash of the code is kept, and it is gone once used
		assertThat(links.findById(student.getId()).orElseThrow().getLinkCodeHash()).isNull();
	}

	@Test
	void theWebhookRefusesUpdatesWithoutTheSecret() throws Exception {
		String code = startCode();

		assertThat(webhook(null, message(chatId, "/start " + code)).statusCode()).isEqualTo(401);
		assertThat(webhook("wrong-secret", message(chatId, "/start " + code)).statusCode()).isEqualTo(401);

		assertThat(links.findById(student.getId()).orElseThrow().isConnected()).isFalse();
		verify(botClient, never()).sendMessage(anyLong(), anyString());
	}

	@Test
	void aLinkWorksOnceAndAnUnknownCodeConnectsNothing() throws Exception {
		String code = startCode();
		webhook("test-secret", message(chatId, "/start " + code));

		long otherChat = chatId + 1;
		webhook("test-secret", message(otherChat, "/start " + code));
		webhook("test-secret", message(otherChat, "/start not-a-real-code"));

		verify(botClient, timeout(2000).times(2)).sendMessage(otherChat, TelegramServiceImpl.LINK_EXPIRED);
		assertThat(links.findByChatId(otherChat)).isEmpty();
		assertThat(links.findById(student.getId()).orElseThrow().getChatId()).isEqualTo(chatId);
	}

	@Test
	void aNewAlertIsSentToTheConnectedChat() throws Exception {
		connect();

		raiseAlert("Absences in Law passed the warning limit");

		verify(botClient, timeout(5000)).sendMessage(eq(chatId), contains("<b>Absences in Law passed the warning limit</b>"));
		verify(botClient, timeout(5000)).sendMessage(eq(chatId), contains("https://spms.test/notifications"));
	}

	@Test
	void aChatThatBlockedTheBotIsDisconnectedOnTheNextAlert() throws Exception {
		connect();
		when(botClient.sendMessage(eq(chatId), contains("<b>"))).thenReturn(Delivery.BLOCKED);

		raiseAlert("Your academic risk is now high");

		verify(botClient, timeout(5000)).sendMessage(eq(chatId), contains("<b>Your academic risk is now high</b>"));
		waitUntil(() -> links.findById(student.getId()).isEmpty());
	}

	@Test
	void blockingTheBotOrSendingStopDisconnects() throws Exception {
		connect();
		String blocked = "{\"update_id\":2,\"my_chat_member\":{\"chat\":{\"id\":" + chatId + ",\"type\":\"private\"},"
				+ "\"new_chat_member\":{\"status\":\"kicked\"}}}";
		assertThat(webhook("test-secret", blocked).statusCode()).isEqualTo(200);
		assertThat(links.findById(student.getId())).isEmpty();

		connect();
		webhook("test-secret", message(chatId, "/stop"));
		verify(botClient).sendMessage(chatId, TelegramServiceImpl.STOPPED);
		assertThat(links.findById(student.getId())).isEmpty();
	}

	@Test
	void disconnectingInSettingsRemovesTheChatAndTellsIt() throws Exception {
		connect();

		HttpResponse<String> response = send(request("/users/me/telegram").header("Authorization", "Bearer " + token).DELETE());

		assertThat(response.statusCode()).isEqualTo(204);
		assertThat(links.findById(student.getId())).isEmpty();
		verify(botClient).sendMessage(chatId, TelegramServiceImpl.DISCONNECTED_FROM_SITE);
	}

}
