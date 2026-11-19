package com.pm.course.backend.ai;

import com.openai.errors.RateLimitException;
import com.openai.errors.UnauthorizedException;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;

import java.io.InterruptedIOException;
import java.time.Duration;
import java.util.List;

/**
 * Talks to an OpenAI-compatible endpoint (Gemini by default, D3) through Spring AI. Logs model, latency and outcome
 * only; prompts and answers never reach the log (D6).
 */
@Slf4j
public class SpringAiGateway implements AiGateway {

	private static final Duration RETRY_AFTER_RATE_LIMIT = Duration.ofMinutes(1);

	private final ChatModel chatModel;

	public SpringAiGateway(AiProperties properties) {
		this(OpenAiChatModel.builder()
				.options(OpenAiChatOptions.builder()
						.baseUrl(properties.effectiveBaseUrl())
						.apiKey(properties.apiKey())
						.model(properties.chatModel())
						.timeout(properties.insightTimeout())
						// No retries: one attempt has to fit the timeout of the feature that waits for it (D4)
						.maxRetries(0)
						.build())
				.build());
	}

	SpringAiGateway(ChatModel chatModel) {
		this.chatModel = chatModel;
	}

	@Override
	public String complete(AiRequest request) {
		Prompt prompt = new Prompt(
				List.of(new SystemMessage(request.systemPrompt()), new UserMessage(request.userMessage())),
				OpenAiChatOptions.builder().model(request.model()).maxTokens(request.maxTokens()).build());
		long started = System.nanoTime();
		try {
			ChatResponse response = chatModel.call(prompt);
			Generation result = response == null ? null : response.getResult();
			// Thinking models spend part of the token budget on thinking; a cut-off answer is not an answer
			if (result != null && "length".equalsIgnoreCase(result.getMetadata().getFinishReason())) {
				throw new AiProviderException("truncated");
			}
			String text = result == null ? null : result.getOutput().getText();
			if (text == null || text.isBlank()) {
				throw new AiProviderException("empty_answer");
			}
			log.info("AI answer from {} in {} ms", request.model(), elapsedMillis(started));
			return text;
		} catch (AiProviderException ex) {
			log.warn("AI call to {} failed after {} ms: {}", request.model(), elapsedMillis(started), ex.getReason());
			throw ex;
		} catch (RuntimeException ex) {
			RuntimeException mapped = map(ex);
			// The exception class tells a wrong model id from an outage; its message may echo the request, so it is not logged
			log.warn("AI call to {} failed after {} ms: {} ({})", request.model(), elapsedMillis(started),
					mapped instanceof AiProviderException provider ? provider.getReason() : AiBusyException.CODE,
					rootCause(ex).getClass().getSimpleName());
			throw mapped;
		}
	}

	/** Turns provider and network errors into our two AI errors; the provider's message is not kept. */
	static RuntimeException map(RuntimeException ex) {
		for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
			if (cause instanceof RateLimitException) {
				return new AiBusyException(RETRY_AFTER_RATE_LIMIT);
			}
			if (cause instanceof UnauthorizedException) {
				return new AiProviderException("unauthorized");
			}
			if (cause instanceof InterruptedIOException) {
				return new AiProviderException("timeout");
			}
		}
		return new AiProviderException("provider_error");
	}

	private static Throwable rootCause(Throwable ex) {
		Throwable cause = ex;
		while (cause.getCause() != null && cause.getCause() != cause) {
			cause = cause.getCause();
		}
		return cause;
	}

	private static long elapsedMillis(long startedNanos) {
		return Duration.ofNanos(System.nanoTime() - startedNanos).toMillis();
	}

}
