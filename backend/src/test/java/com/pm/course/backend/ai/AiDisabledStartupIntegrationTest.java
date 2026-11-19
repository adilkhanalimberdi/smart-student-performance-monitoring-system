package com.pm.course.backend.ai;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.ApplicationContext;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * US18: "The application must start without an AI key". The test profile sets no AI settings at all (B6).
 */
@SpringBootTest(properties = {"spring.profiles.active=test", "app.ai.api-key=", "app.ai.chat-model="})
@Testcontainers
class AiDisabledStartupIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	@Autowired
	private ApplicationContext context;

	@Test
	void startsWithoutAnAiKeyAndTurnsAiOff() {
		assertThat(context.getBean(AiGateway.class)).isInstanceOf(DisabledAiGateway.class);
		assertThat(context.getBean(AiProperties.class).insightsOn()).isFalse();
		assertThat(context.getBeanNamesForType(org.springframework.ai.chat.model.ChatModel.class)).isEmpty();
	}

}
