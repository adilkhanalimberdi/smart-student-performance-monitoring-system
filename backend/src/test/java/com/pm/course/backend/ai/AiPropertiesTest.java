package com.pm.course.backend.ai;

import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

class AiPropertiesTest {

	private static AiProperties props(String key, String baseUrl, String model, String insightModel, Boolean insights) {
		return new AiProperties(key, baseUrl, model, insightModel, insights, null, null, null, null);
	}

	@Test
	void aiIsAvailableOnlyWithKeyAndModel() {
		assertThat(props("k", "", "gemini-4-hydrogen", "", null).available()).isTrue();
		assertThat(props("", "", "gemini-4-hydrogen", "", null).available()).isFalse();
		assertThat(props("k", "", "  ", "", null).available()).isFalse();
		assertThat(props(null, null, null, null, null).available()).isFalse();
	}

	@Test
	void releaseFlagsWorkOnlyWhileAiIsAvailable() {
		assertThat(props("k", "", "m", "", true).insightsOn()).isTrue();
		assertThat(props("k", "", "m", "", false).insightsOn()).isFalse();
		assertThat(props("", "", "m", "", true).insightsOn()).isFalse();
		assertThat(props("", "", "m", "", true).chatOn()).isFalse();
		assertThat(props("k", "", "m", "", true).chatOn()).as("off by default until the assistant ships").isFalse();
	}

	@Test
	void endpointFollowsTheModelIdUnlessSetExplicitly() {
		assertThat(props("k", "", "gemini-4-hydrogen", "", null).effectiveBaseUrl()).isEqualTo(AiProperties.GEMINI_BASE_URL);
		assertThat(props("k", "", "liquid/lfm-2.5-2.6b:free", "", null).effectiveBaseUrl()).isEqualTo(AiProperties.OPENROUTER_BASE_URL);
		assertThat(props("k", "https://example.test/v1", "liquid/x", "", null).effectiveBaseUrl()).isEqualTo("https://example.test/v1");
		assertThat(props("k", "", "gemini-4-hydrogen", "", null).providerCode()).isEqualTo("GEMINI");
		assertThat(props("k", "", "vendor/model", "", null).providerCode()).isEqualTo("OPENROUTER");
		assertThat(props("k", "https://api.anthropic.com/v1", "claude", "", null).providerCode()).isNull();
	}

	@Test
	void insightModelDefaultsToTheChatModel() {
		assertThat(props("k", "", "chat-model", "", null).effectiveInsightModel()).isEqualTo("chat-model");
		assertThat(props("k", "", "chat-model", "lite-model", null).effectiveInsightModel()).isEqualTo("lite-model");
	}

	@Test
	void timeoutsHaveSafeDefaults() {
		AiProperties properties = props("k", "", "m", "", null);
		assertThat(properties.insightTimeout()).isEqualTo(Duration.ofSeconds(90));
		assertThat(properties.insightRegenerateCooldown()).isEqualTo(Duration.ofMinutes(10));
		assertThat(properties.insightMaxTokens()).isPositive();
	}

}
