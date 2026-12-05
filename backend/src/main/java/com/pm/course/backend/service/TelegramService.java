package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.TelegramLinkResponse;
import com.pm.course.backend.dto.response.TelegramStatusResponse;
import com.pm.course.backend.integration.telegram.dto.TelegramUpdate;

import java.util.UUID;

/** Notifications in Telegram (D35): connecting a chat through the bot, and sending it the same alerts as the site. */
public interface TelegramService {

	TelegramStatusResponse getStatus(UUID userId);

	/** A new one-time link to the bot; an older one stops working, an already connected chat stays until it is replaced. */
	TelegramLinkResponse createLink(UUID userId);

	void disconnect(UUID userId);

	/** True only when Telegram is on and {@code secret} is the webhook secret. */
	boolean isWebhookSecretValid(String secret);

	/** /start with a code connects the chat, /stop and blocking the bot disconnect it. */
	void handleUpdate(TelegramUpdate update);

	/** Sends one alert to the user's chat, if they connected one; a chat that blocked the bot is disconnected. */
	void deliver(UUID userId, String title, String message);

}
