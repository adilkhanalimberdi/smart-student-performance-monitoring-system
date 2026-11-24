package com.pm.course.backend.ai;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.net.URI;

/**
 * Chooses the AI gateway at startup. Spring AI's own chat model auto-configuration is switched off in
 * application.yaml ({@code spring.ai.model.chat: none}), so nothing tries to reach a provider without a key (D4).
 */
@Slf4j
@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class AiConfiguration {

	@Bean
	public AiGateway aiGateway(AiProperties properties) {
		if (!properties.available()) {
			log.info("AI features are off: AI_MODEL_API_KEY or AI_MODEL_ID is not set");
			return new DisabledAiGateway();
		}
		log.info("AI features are on: model {} at {} (insights {}, chat {})", properties.chatModel(),
				URI.create(properties.effectiveBaseUrl()).getHost(), properties.insightsOn(), properties.chatOn());
		return new SpringAiGateway(properties);
	}

}
