package com.pm.course.backend.dto.response;

import java.time.Instant;

/** Whether this server can send Telegram notifications and whether the user's chat is connected. */
public record TelegramStatusResponse(boolean isAvailable, boolean isConnected, Instant connectedAt) {
}
