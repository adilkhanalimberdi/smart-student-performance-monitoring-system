package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;

/**
 * The only way the application talks to an AI model (D4). There is one real implementation and one for when AI is
 * off, so callers never check the configuration themselves.
 */
public interface AiGateway {

	/**
	 * Sends one system prompt and one user message and returns the answer text.
	 *
	 * @throws AiUnavailableException AI is not configured
	 * @throws AiBusyException        the provider or our AI executor is at its limit; try again later
	 * @throws AiProviderException    the provider failed, did not answer in time, or the answer was cut off
	 */
	String complete(AiRequest request);

	/**
	 * The answer must arrive within {@code app.ai.insight-timeout}, the timeout of the client.
	 *
	 * @param model        model id
	 * @param systemPrompt instructions
	 * @param userMessage  the data and the question
	 * @param maxTokens    longest answer, thinking included for thinking models
	 */
	record AiRequest(String model, String systemPrompt, String userMessage, int maxTokens) {}

}
