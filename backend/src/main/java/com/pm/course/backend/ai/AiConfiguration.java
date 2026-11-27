package com.pm.course.backend.ai;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.net.URI;
import java.net.URISyntaxException;

/**
 * Chooses the AI gateway at startup. Spring AI's own chat model auto-configuration is switched off in
 * application.yaml ({@code spring.ai.model.chat: none}), so nothing tries to reach a provider without a key (D4).
 */
@Slf4j
@Configuration
@EnableConfigurationProperties({AiProperties.class, com.pm.course.backend.ai.chat.AssistantProperties.class})
public class AiConfiguration {

	@Bean
	public AiGateway aiGateway(AiProperties properties) {
		if (!properties.available()) {
			log.info("AI features are off: AI_MODEL_API_KEY or AI_MODEL_ID is not set");
			return new DisabledAiGateway();
		}
		String host = httpHost(properties.effectiveBaseUrl());
		if (host == null) {
			log.warn("AI features are off: AI_BASE_URL is not a valid http(s) URL");
			return new DisabledAiGateway();
		}
		log.info("AI features are on: model {} at {} (insights {}, chat {})", properties.chatModel(), host,
				properties.insightsOn(), properties.chatOn());
		return new SpringAiGateway(properties);
	}

	/**
	 * A pool for AI work, apart from the SDU sync workers, so slow model calls can never starve syncs on the small
	 * production backend (D22). A full queue rejects new work instead of growing. Deliberately not a bean: a
	 * TaskExecutor bean would replace Spring Boot's default executor that {@code @Async} sync work runs on.
	 */
	public static ThreadPoolTaskExecutor newAiExecutor() {
		ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
		executor.setCorePoolSize(2);
		executor.setMaxPoolSize(2);
		executor.setQueueCapacity(10);
		executor.setThreadNamePrefix("ai-");
		executor.setWaitForTasksToCompleteOnShutdown(false);
		executor.initialize();
		return executor;
	}

	/** The host of an http(s) URL, or null when the URL is not one. */
	static String httpHost(String url) {
		try {
			URI uri = new URI(url);
			boolean http = "https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme());
			return http && uri.getHost() != null ? uri.getHost() : null;
		} catch (URISyntaxException ex) {
			return null;
		}
	}

}
