package com.pm.course.backend.dto.response;

import java.time.Instant;

/** The one-time t.me link that opens the bot with the user's code; it stops working at {@code expiresAt}. */
public record TelegramLinkResponse(String url, Instant expiresAt) {
}
