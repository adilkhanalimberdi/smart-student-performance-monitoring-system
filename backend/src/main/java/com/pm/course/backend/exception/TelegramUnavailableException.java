package com.pm.course.backend.exception;

/** Telegram is not configured on this server, or the bot is not reachable yet. Answered with 503 {@code TELEGRAM_UNAVAILABLE}. */
public class TelegramUnavailableException extends RuntimeException {

	public static final String CODE = "TELEGRAM_UNAVAILABLE";

	public TelegramUnavailableException() {
		super("Telegram notifications are not available right now");
	}

}
