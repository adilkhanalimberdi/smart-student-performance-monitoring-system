package com.pm.course.backend.service.impl;

import com.pm.course.backend.integration.telegram.TelegramProperties;
import com.pm.course.backend.model.entity.AlertCreatedEvent;
import com.pm.course.backend.service.TelegramService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends each new alert to Telegram once it is committed, off the request or sync thread, so a slow Telegram never
 * delays a sync and a rolled-back alert is never sent.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TelegramAlertNotifier {

	private final TelegramProperties properties;
	private final TelegramService telegramService;

	@Async
	@TransactionalEventListener(fallbackExecution = true)
	public void onAlertCreated(AlertCreatedEvent event) {
		if (!properties.isEnabled()) return;
		try {
			telegramService.deliver(event.userId(), event.title(), event.message());
		} catch (RuntimeException ex) {
			log.warn("Telegram notification for user {} failed: {}", event.userId(), ex.getClass().getSimpleName());
		}
	}

}
