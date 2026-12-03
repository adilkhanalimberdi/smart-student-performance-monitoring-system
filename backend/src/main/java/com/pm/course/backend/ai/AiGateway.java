package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;

import java.util.List;
import java.util.function.Consumer;

/**
 * The only way the application talks to an AI model (D4, D29). Each implementation is one provider and chooses its
 * own model, so callers never check the configuration themselves.
 */
public interface AiGateway {

	/**
	 * Sends the system prompt and the conversation and returns the finished answer.
	 *
	 * @param onText receives the whole text written so far while the answer is being written, where the provider can
	 *               stream; never called with a cut-off answer presented as finished
	 * @throws AiUnavailableException AI is not configured
	 * @throws AiBusyException        the provider or our AI executor is at its limit; try again later
	 * @throws AiProviderException    the provider failed, refused, did not answer in time, or the answer was cut off
	 */
	AiAnswer complete(AiRequest request, Consumer<String> onText);

	/** The same without following the answer while it is written. */
	default AiAnswer complete(AiRequest request) {
		return complete(request, text -> {});
	}

	/** What the answer is for; a provider may use another model or effort for each. */
	enum Purpose { CHAT, INSIGHT }

	enum Role { USER, ASSISTANT }

	record Turn(Role role, String text) {}

	/**
	 * @param purpose      what the answer is for
	 * @param systemPrompt instructions and the student's data; the same within a conversation, so providers can cache it
	 * @param turns        the conversation, oldest first, ending with the user's question
	 * @param maxTokens    longest answer for providers without their own limit, thinking included
	 */
	record AiRequest(Purpose purpose, String systemPrompt, List<Turn> turns, int maxTokens) {

		public static AiRequest single(Purpose purpose, String systemPrompt, String userMessage, int maxTokens) {
			return new AiRequest(purpose, systemPrompt, List.of(new Turn(Role.USER, userMessage)), maxTokens);
		}
	}

	/**
	 * @param text         the answer
	 * @param model        the model that wrote it
	 * @param inputTokens  tokens read, cached ones included; null when the provider did not say
	 * @param outputTokens tokens written, thinking included; null when the provider did not say
	 */
	record AiAnswer(String text, String model, Integer inputTokens, Integer outputTokens) {}

}
