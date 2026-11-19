package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;

import java.time.Duration;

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
	 * @throws AiProviderException    the provider failed or did not answer in time
	 */
	String complete(AiRequest request);

	/**
	 * @param model        model id
	 * @param systemPrompt instructions
	 * @param userMessage  the data and the question
	 * @param timeout      longest wait for the answer
	 * @param maxTokens    longest answer
	 */
	record AiRequest(String model, String systemPrompt, String userMessage, Duration timeout, int maxTokens) {}

}
