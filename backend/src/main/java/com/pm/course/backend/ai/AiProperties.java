package com.pm.course.backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * AI settings (decisions D3, D4, D25). AI is available only when both the key and the chat model are set; without
 * them the application runs with every AI feature hidden.
 *
 * @param apiKey                    provider API key; empty means AI is off
 * @param baseUrl                   OpenAI-compatible endpoint; empty means it is chosen from the model id (D25)
 * @param chatModel                 model for the assistant chat, and for insights unless {@code insightModel} is set
 * @param insightModel              model for the US18 risk insight; empty means {@code chatModel}
 * @param insightsEnabled           release flag of the risk insight, effective only while AI is available
 * @param chatEnabled               release flag of the assistant chat, effective only while AI is available
 * @param insightTimeout            longest wait for one AI answer (the client's timeout; insights run in the background)
 * @param insightMaxTokens          longest insight answer, thinking tokens included
 * @param insightRegenerateCooldown shortest time between two insights an advisor asks for about one student
 */
@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(
		String apiKey,
		String baseUrl,
		String chatModel,
		String insightModel,
		Boolean insightsEnabled,
		Boolean chatEnabled,
		Duration insightTimeout,
		Integer insightMaxTokens,
		Duration insightRegenerateCooldown
) {

	/** Google's OpenAI-compatible endpoint (D3), the default provider. */
	public static final String GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
	/** OpenRouter, whose model ids look like {@code vendor/model}; production used it before D3. */
	public static final String OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

	public AiProperties {
		apiKey = trimToEmpty(apiKey);
		baseUrl = trimToEmpty(baseUrl);
		chatModel = trimToEmpty(chatModel);
		insightModel = trimToEmpty(insightModel);
		if (insightsEnabled == null) {
			insightsEnabled = true;
		}
		if (chatEnabled == null) {
			// Off until the assistant ships (WP-4.1), so the privacy note does not mention a chat that does not exist
			chatEnabled = false;
		}
		if (insightTimeout == null) {
			insightTimeout = Duration.ofSeconds(90);
		}
		if (insightMaxTokens == null || insightMaxTokens < 1) {
			insightMaxTokens = 2000;
		}
		if (insightRegenerateCooldown == null) {
			insightRegenerateCooldown = Duration.ofMinutes(10);
		}
	}

	/** Key and model are both set. */
	public boolean available() {
		return !apiKey.isEmpty() && !chatModel.isEmpty();
	}

	public boolean insightsOn() {
		return available() && insightsEnabled;
	}

	public boolean chatOn() {
		return available() && chatEnabled;
	}

	public String effectiveInsightModel() {
		return insightModel.isEmpty() ? chatModel : insightModel;
	}

	/**
	 * The configured endpoint, or one chosen from the model id: OpenRouter ids are {@code vendor/model}, Gemini ids
	 * have no slash. Keeps production working before and after its key is switched to Gemini, with no compose change.
	 */
	public String effectiveBaseUrl() {
		if (!baseUrl.isEmpty()) {
			return baseUrl;
		}
		return chatModel.contains("/") ? OPENROUTER_BASE_URL : GEMINI_BASE_URL;
	}

	/** Stable code of the provider for the privacy note: GEMINI, OPENROUTER, or null for any other endpoint. */
	public String providerCode() {
		String url = effectiveBaseUrl();
		if (url.contains("generativelanguage.googleapis.com")) {
			return "GEMINI";
		}
		if (url.contains("openrouter.ai")) {
			return "OPENROUTER";
		}
		return null;
	}

	private static String trimToEmpty(String value) {
		return value == null ? "" : value.trim();
	}

}
