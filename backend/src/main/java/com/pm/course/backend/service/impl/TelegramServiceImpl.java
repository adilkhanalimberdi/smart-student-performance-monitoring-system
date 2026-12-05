package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.response.TelegramLinkResponse;
import com.pm.course.backend.dto.response.TelegramStatusResponse;
import com.pm.course.backend.exception.TelegramUnavailableException;
import com.pm.course.backend.integration.telegram.TelegramBotClient;
import com.pm.course.backend.integration.telegram.TelegramBotClient.Delivery;
import com.pm.course.backend.integration.telegram.TelegramProperties;
import com.pm.course.backend.integration.telegram.dto.TelegramUpdate;
import com.pm.course.backend.model.entity.TelegramLink;
import com.pm.course.backend.repository.TelegramLinkRepository;
import com.pm.course.backend.service.TelegramService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.util.HtmlUtils;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
public class TelegramServiceImpl implements TelegramService {

	static final String CONNECTED = "Connected. SPMS will send your notifications here: absences close to the limit, "
			+ "risk changes and SDU access. Send /stop to turn them off.";
	static final String HOW_TO_CONNECT = "To get SPMS notifications here, open Settings in SPMS and press Connect Telegram.";
	static final String LINK_EXPIRED = "This link has expired or was already used. Open Settings in SPMS and press "
			+ "Connect Telegram again.";
	static final String STOPPED = "Notifications are off. You can connect again from Settings in SPMS.";
	static final String ONLY_NOTIFICATIONS = "SPMS only sends notifications here. Send /stop to turn them off.";
	static final String DISCONNECTED_FROM_SITE = "You disconnected Telegram in SPMS, so notifications are off.";

	// 24 random bytes: 32 characters, within the 64 Telegram allows after /start
	private static final int CODE_BYTES = 24;

	private final TelegramProperties properties;
	private final TelegramBotClient botClient;
	private final TelegramLinkRepository links;
	private final TransactionTemplate transactionTemplate;
	private final SecureRandom random = new SecureRandom();
	private volatile String botUsername;

	public TelegramServiceImpl(TelegramProperties properties, TelegramBotClient botClient, TelegramLinkRepository links,
							   TransactionTemplate transactionTemplate) {
		this.properties = properties;
		this.botClient = botClient;
		this.links = links;
		this.transactionTemplate = transactionTemplate;
	}

	/** Registers the webhook on every start, so a new address or secret needs no manual step. */
	@EventListener(ApplicationReadyEvent.class)
	public void connectBot() {
		if (!properties.isEnabled()) {
			log.info("Telegram notifications are off: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET or TELEGRAM_WEBHOOK_URL is not set");
			return;
		}
		botUsername = botClient.fetchBotUsername().orElse(null);
		boolean isRegistered = botClient.registerWebhook(properties.webhookUrl(), properties.webhookSecret());
		log.info("Telegram bot {}: webhook {}", botUsername != null ? "@" + botUsername : "not reachable",
				isRegistered ? "registered" : "not registered");
	}

	@Override
	public TelegramStatusResponse getStatus(UUID userId) {
		Optional<TelegramLink> link = links.findById(userId).filter(TelegramLink::isConnected);
		return new TelegramStatusResponse(properties.isEnabled(), link.isPresent(), link.map(TelegramLink::getConnectedAt).orElse(null));
	}

	@Override
	public TelegramLinkResponse createLink(UUID userId) {
		if (!properties.isEnabled()) throw new TelegramUnavailableException();
		String username = knownBotUsername();
		String code = newCode();
		Instant expiresAt = Instant.now().plus(properties.linkTtl());
		transactionTemplate.executeWithoutResult(status -> {
			TelegramLink link = links.findById(userId).orElseGet(() -> TelegramLink.builder().userId(userId).build());
			link.setLinkCodeHash(hash(code));
			link.setLinkCodeExpiresAt(expiresAt);
			links.save(link);
		});
		return new TelegramLinkResponse("https://t.me/" + username + "?start=" + code, expiresAt);
	}

	@Override
	public void disconnect(UUID userId) {
		Optional<TelegramLink> removed = transactionTemplate.execute(status -> {
			Optional<TelegramLink> link = links.findById(userId);
			link.ifPresent(links::delete);
			return link;
		});
		removed.filter(TelegramLink::isConnected).ifPresent(link -> botClient.sendMessage(link.getChatId(), DISCONNECTED_FROM_SITE));
	}

	@Override
	public boolean isWebhookSecretValid(String secret) {
		return properties.isEnabled() && secret != null && MessageDigest.isEqual(
				secret.getBytes(StandardCharsets.UTF_8), properties.webhookSecret().getBytes(StandardCharsets.UTF_8));
	}

	@Override
	public void handleUpdate(TelegramUpdate update) {
		if (update.myChatMember() != null) {
			handleMembership(update.myChatMember());
			return;
		}
		TelegramUpdate.Message message = update.message();
		if (message == null || message.chat() == null || !message.chat().isPrivate() || message.text() == null) return;
		long chatId = message.chat().id();
		String text = message.text().trim();
		// The reply goes out after the change is saved, so the chat never reads "Connected" for a link that was not kept
		String reply = transactionTemplate.execute(status -> answer(chatId, text));
		if (reply != null) botClient.sendMessage(chatId, reply);
	}

	private String answer(long chatId, String text) {
		if (text.equals("/stop")) {
			Optional<TelegramLink> link = links.findByChatId(chatId);
			link.ifPresent(links::delete);
			return link.isPresent() ? STOPPED : HOW_TO_CONNECT;
		}
		if (!text.startsWith("/start")) {
			return links.findByChatId(chatId).isPresent() ? ONLY_NOTIFICATIONS : HOW_TO_CONNECT;
		}
		String code = text.substring("/start".length()).trim();
		if (code.isEmpty()) return HOW_TO_CONNECT;
		Instant now = Instant.now();
		Optional<TelegramLink> pending = links.findByLinkCodeHash(hash(code))
				.filter(link -> link.getLinkCodeExpiresAt() != null && link.getLinkCodeExpiresAt().isAfter(now));
		if (pending.isEmpty()) return LINK_EXPIRED;
		TelegramLink link = pending.get();
		// One chat gets one account's notifications: a chat that was connected to another account moves to this one
		links.findByChatId(chatId).filter(other -> !other.getUserId().equals(link.getUserId())).ifPresent(other -> {
			links.delete(other);
			links.flush();
		});
		link.setChatId(chatId);
		link.setLinkCodeHash(null);
		link.setLinkCodeExpiresAt(null);
		link.setConnectedAt(now);
		links.save(link);
		return CONNECTED;
	}

	private void handleMembership(TelegramUpdate.ChatMemberUpdate change) {
		if (change.chat() == null || !change.chat().isPrivate() || change.newChatMember() == null || !change.newChatMember().hasLeft()) return;
		transactionTemplate.executeWithoutResult(status -> links.findByChatId(change.chat().id()).ifPresent(links::delete));
	}

	@Override
	public void deliver(UUID userId, String title, String message) {
		Optional<TelegramLink> link = links.findById(userId).filter(TelegramLink::isConnected);
		if (link.isEmpty()) return;
		Delivery delivery = botClient.sendMessage(link.get().getChatId(), format(title, message));
		if (delivery == Delivery.BLOCKED) {
			// The user blocked the bot or deleted the chat: stop trying; they can connect again from Settings
			transactionTemplate.executeWithoutResult(status -> links.findById(userId)
					.filter(current -> link.get().getChatId().equals(current.getChatId()))
					.ifPresent(links::delete));
			log.info("Telegram chat of user {} no longer accepts messages; disconnected", userId);
		}
	}

	private String format(String title, String message) {
		return "<b>" + HtmlUtils.htmlEscape(title) + "</b>\n" + HtmlUtils.htmlEscape(message)
				+ "\n\n<a href=\"" + appOrigin() + "/notifications\">Open in SPMS</a>";
	}

	// The site is served from the same origin as the webhook
	private String appOrigin() {
		URI uri = URI.create(properties.webhookUrl());
		return uri.getScheme() + "://" + uri.getAuthority();
	}

	private String knownBotUsername() {
		if (botUsername == null) botUsername = botClient.fetchBotUsername().orElse(null);
		if (botUsername == null) throw new TelegramUnavailableException();
		return botUsername;
	}

	private String newCode() {
		byte[] bytes = new byte[CODE_BYTES];
		random.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	static String hash(String code) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(code.getBytes(StandardCharsets.UTF_8)));
		} catch (NoSuchAlgorithmException ex) {
			throw new IllegalStateException("SHA-256 is missing from this JVM", ex);
		}
	}

}
