package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.TelegramUnavailableException;
import com.pm.course.backend.integration.telegram.TelegramBotClient;
import com.pm.course.backend.integration.telegram.TelegramProperties;
import com.pm.course.backend.repository.TelegramLinkRepository;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

/** Without a bot token, webhook secret and URL, Telegram is off: nothing is called and no link is handed out. */
class TelegramServiceDisabledTest {

	private final TelegramBotClient botClient = mock(TelegramBotClient.class);
	private final TelegramServiceImpl service = new TelegramServiceImpl(
			new TelegramProperties("token", "", "https://spms.test/api/v1/telegram/webhook", null, null),
			botClient, mock(TelegramLinkRepository.class), mock(TransactionTemplate.class));

	@Test
	void anyMissingSettingTurnsItOff() {
		assertThat(new TelegramProperties("token", "secret", "https://x/y", null, null).isEnabled()).isTrue();
		assertThat(new TelegramProperties(null, "secret", "https://x/y", null, null).isEnabled()).isFalse();
		assertThat(new TelegramProperties("token", "secret", " ", null, null).isEnabled()).isFalse();
	}

	@Test
	void whenOffItRefusesLinksAndEveryWebhookCallWithoutAskingTelegram() {
		assertThatThrownBy(() -> service.createLink(UUID.randomUUID())).isInstanceOf(TelegramUnavailableException.class);
		assertThat(service.isWebhookSecretValid("")).isFalse();
		service.connectBot();
		verifyNoInteractions(botClient);
	}

}
