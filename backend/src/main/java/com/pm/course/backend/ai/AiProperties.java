package com.pm.course.backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * AI settings (decisions D3, D4, D25, D29). Claude answers when it has a key; the OpenAI-compatible provider (Gemini)
 * answers when Claude is not configured or fails. With neither, the application runs with every AI feature hidden.
 *
 * @param apiKey                    key of the OpenAI-compatible provider; empty means that provider is off
 * @param baseUrl                   OpenAI-compatible endpoint; empty means it is chosen from the model id (D25)
 * @param chatModel                 its model for the chat, and for insights unless {@code insightModel} is set
 * @param insightModel              its model for the US18 risk insight; empty means {@code chatModel}
 * @param insightsEnabled           release flag of the risk insight, effective only while AI is available
 * @param chatEnabled               release flag of the assistant chat, effective only while AI is available
 * @param insightTimeout            longest wait for one AI answer (the client's timeout; insights run in the background)
 * @param insightMaxTokens          longest insight answer, thinking tokens included
 * @param insightRegenerateCooldown shortest time between two insights an advisor asks for about one student
 * @param insightDailyMax           insights written per day over all students, the other part of what AI can cost
 * @param claude                    Claude, the first provider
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
		Duration insightRegenerateCooldown,
		Integer insightDailyMax,
		Claude claude
) {

	/**
	 * @param apiKey        Anthropic API key; empty means Claude is off
	 * @param model         model id
	 * @param chatEffort    how much Claude thinks before a chat answer; low keeps the first words fast
	 * @param insightEffort the same for an insight nobody waits for
	 * @param maxTokens     longest answer, thinking included
	 * @param timeout       longest wait for one answer
	 * @param baseUrl       endpoint; empty means Anthropic's own (tests use a local one)
	 */
	public record Claude(String apiKey, String model, String chatEffort, String insightEffort, Integer maxTokens,
						 Duration timeout, String baseUrl) {

		public Claude {
			apiKey = trimToEmpty(apiKey);
			model = trimToEmpty(model).isEmpty() ? "claude-sonnet-5-5" : model.trim();
			chatEffort = trimToEmpty(chatEffort).isEmpty() ? "low" : chatEffort.trim().toLowerCase(Locale.ROOT);
			insightEffort = trimToEmpty(insightEffort).isEmpty() ? "medium" : insightEffort.trim().toLowerCase(Locale.ROOT);
			if (maxTokens == null || maxTokens < 1) {
				maxTokens = 6_000;
			}
			if (timeout == null) {
				timeout = Duration.ofSeconds(90);
			}
			baseUrl = trimToEmpty(baseUrl);
		}

		public boolean isConfigured() {
			return !apiKey.isEmpty();
		}
	}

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
			chatEnabled = true;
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
		if (insightDailyMax == null || insightDailyMax < 1) {
			insightDailyMax = 200;
		}
		if (claude == null) {
			claude = new Claude(null, null, null, null, null, null, null);
		}
	}

	/** Some provider is configured. */
	public boolean available() {
		return claude.isConfigured() || hasCompatibleProvider();
	}

	/** The OpenAI-compatible provider (Gemini) has its key and model, and its endpoint is a URL. */
	public boolean hasCompatibleProvider() {
		return !apiKey.isEmpty() && !chatModel.isEmpty() && AiConfiguration.httpHost(effectiveBaseUrl()) != null;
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

	/** Stable code of the first provider for the privacy note: CLAUDE, GEMINI, OPENROUTER or OTHER. */
	public String providerCode() {
		return claude.isConfigured() ? "CLAUDE" : compatibleProviderCode();
	}

	/** Code of the provider that answers when Claude fails, or null when there is none. */
	public String fallbackProviderCode() {
		return claude.isConfigured() && hasCompatibleProvider() ? compatibleProviderCode() : null;
	}

	/** Every service that may receive data now, the first one first. */
	public List<String> providerCodes() {
		return Stream.of(providerCode(), fallbackProviderCode()).filter(Objects::nonNull).toList();
	}

	private String compatibleProviderCode() {
		String url = effectiveBaseUrl();
		if (url.contains("generativelanguage.googleapis.com")) {
			return "GEMINI";
		}
		if (url.contains("openrouter.ai")) {
			return "OPENROUTER";
		}
		// Never null: the notice must not leave out a service it has no name for
		return "OTHER";
	}

	private static String trimToEmpty(String value) {
		return value == null ? "" : value.trim();
	}

}
