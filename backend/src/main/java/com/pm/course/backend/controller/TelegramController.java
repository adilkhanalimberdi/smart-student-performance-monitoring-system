package com.pm.course.backend.controller;

import com.pm.course.backend.dto.response.ApiResponse;
import com.pm.course.backend.dto.response.TelegramLinkResponse;
import com.pm.course.backend.dto.response.TelegramStatusResponse;
import com.pm.course.backend.integration.telegram.dto.TelegramUpdate;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.service.TelegramService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** Telegram notifications: the user's own connection, and the webhook Telegram calls with updates from the bot. */
@RestController
@RequiredArgsConstructor
public class TelegramController {

	static final String SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token";

	private final TelegramService telegramService;

	@GetMapping("/users/me/telegram")
	@PreAuthorize("hasAnyRole('STUDENT', 'ADVISOR')")
	public ResponseEntity<ApiResponse<TelegramStatusResponse>> getStatus(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(telegramService.getStatus(me.getId())));
	}

	@PostMapping("/users/me/telegram/link")
	@PreAuthorize("hasAnyRole('STUDENT', 'ADVISOR')")
	public ResponseEntity<ApiResponse<TelegramLinkResponse>> createLink(@AuthenticationPrincipal CustomUserDetails me) {
		return ResponseEntity.ok(ApiResponse.success(telegramService.createLink(me.getId())));
	}

	@DeleteMapping("/users/me/telegram")
	@PreAuthorize("hasAnyRole('STUDENT', 'ADVISOR')")
	public ResponseEntity<Void> disconnect(@AuthenticationPrincipal CustomUserDetails me) {
		telegramService.disconnect(me.getId());
		return ResponseEntity.noContent().build();
	}

	/**
	 * Called by Telegram only: without the secret it is refused. A handled update always answers 200, so Telegram does
	 * not resend it.
	 */
	@PostMapping("/telegram/webhook")
	public ResponseEntity<Void> receiveUpdate(@RequestHeader(value = SECRET_HEADER, required = false) String secret,
											  @RequestBody TelegramUpdate update) {
		if (!telegramService.isWebhookSecretValid(secret)) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
		telegramService.handleUpdate(update);
		return ResponseEntity.ok().build();
	}

}
