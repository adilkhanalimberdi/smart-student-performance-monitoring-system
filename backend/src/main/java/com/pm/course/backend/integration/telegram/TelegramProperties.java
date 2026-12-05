package com.pm.course.backend.integration.telegram;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Telegram notifications (D35). Off unless the bot token, the webhook secret and the webhook URL are all set.
 *
 * @param botToken      the token BotFather gave for the bot; never logged
 * @param webhookSecret the secret Telegram sends back in {@code X-Telegram-Bot-Api-Secret-Token} with every update
 * @param webhookUrl    the public HTTPS address of {@code POST /api/v1/telegram/webhook}
 * @param apiBaseUrl    the Bot API origin, replaced in tests
 * @param linkTtl       how long a "Connect Telegram" link works
 */
@ConfigurationProperties(prefix = "app.telegram")
public record TelegramProperties(
		String botToken,
		String webhookSecret,
		String webhookUrl,
		String apiBaseUrl,
		Duration linkTtl
) {

	public TelegramProperties {
		apiBaseUrl = isBlank(apiBaseUrl) ? "https://api.telegram.org" : apiBaseUrl;
		linkTtl = linkTtl == null ? Duration.ofMinutes(10) : linkTtl;
	}

	public boolean isEnabled() {
		return !isBlank(botToken) && !isBlank(webhookSecret) && !isBlank(webhookUrl);
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}

}
