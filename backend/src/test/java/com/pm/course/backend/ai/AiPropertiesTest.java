package com.pm.course.backend.ai;

import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;

class AiPropertiesTest {

	private static AiProperties props(String key, String baseUrl, String model, String insightModel, Boolean insights) {
		return new AiProperties(key, baseUrl, model, insightModel, insights, null, null, null, null, null, null);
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
		assertThat(props("k", "", "m", "", true).chatOn()).isTrue();
	}

	@Test
	void endpointFollowsTheModelIdUnlessSetExplicitly() {
		assertThat(props("k", "", "gemini-4-hydrogen", "", null).effectiveBaseUrl()).isEqualTo(AiProperties.GEMINI_BASE_URL);
		assertThat(props("k", "", "liquid/lfm-2.5-2.6b:free", "", null).effectiveBaseUrl()).isEqualTo(AiProperties.OPENROUTER_BASE_URL);
		assertThat(props("k", "https://example.test/v1", "liquid/x", "", null).effectiveBaseUrl()).isEqualTo("https://example.test/v1");
		assertThat(props("k", "", "gemini-4-hydrogen", "", null).providerCode()).isEqualTo("GEMINI");
		assertThat(props("k", "", "vendor/model", "", null).providerCode()).isEqualTo("OPENROUTER");
		assertThat(props("k", "https://api.anthropic.com/v1", "claude", "", null).providerCode()).isEqualTo("OTHER");
	}

	@Test
	void insightModelDefaultsToTheChatModel() {
		assertThat(props("k", "", "chat-model", "", null).effectiveInsightModel()).isEqualTo("chat-model");
		assertThat(props("k", "", "chat-model", "lite-model", null).effectiveInsightModel()).isEqualTo("lite-model");
	}

	private static AiProperties withClaude(String geminiKey, String claudeKey) {
		return new AiProperties(geminiKey, "", "gemini-4-hydrogen", "", null, null, null, null, null, null,
				new AiProperties.Claude(claudeKey, "", "", "", null, null, ""));
	}

	@Test
	void claudeComesFirstAndGeminiStaysAsTheFallback() {
		assertThat(withClaude("g", "c").providerCode()).isEqualTo("CLAUDE");
		assertThat(withClaude("g", "c").fallbackProviderCode()).isEqualTo("GEMINI");
		assertThat(withClaude("", "c").available()).isTrue();
		assertThat(withClaude("", "c").fallbackProviderCode()).isNull();
		assertThat(withClaude("g", "").providerCode()).isEqualTo("GEMINI");
		assertThat(withClaude("g", "").fallbackProviderCode()).isNull();
		assertThat(withClaude("g", "c").claude().model()).isEqualTo("claude-sonnet-5-5");
		assertThat(withClaude("g", "c").claude().chatEffort()).isEqualTo("low");
	}

	@Test
	void timeoutsHaveSafeDefaults() {
		AiProperties properties = props("k", "", "m", "", null);
		assertThat(properties.insightTimeout()).isEqualTo(Duration.ofSeconds(90));
		assertThat(properties.insightRegenerateCooldown()).isEqualTo(Duration.ofMinutes(10));
		assertThat(properties.insightMaxTokens()).isPositive();
	}

}
