package com.pm.course.backend.ai;

import com.openai.errors.RateLimitException;
import com.openai.errors.UnauthorizedException;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.metadata.Usage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;

import java.io.InterruptedIOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Consumer;
import java.util.regex.Pattern;

/**
 * Talks to an OpenAI-compatible endpoint (Gemini by default, D3) through Spring AI. Logs model, latency and outcome
 * only; prompts and answers never reach the log (D6).
 */
@Slf4j
public class SpringAiGateway implements AiGateway {

	private static final Duration RETRY_AFTER_RATE_LIMIT = Duration.ofMinutes(1);
	private static final Pattern THOUGHT = Pattern.compile("(?is)<thought>.*?(</thought>|$)");
	private static final Pattern UNTIL_THOUGHT_END = Pattern.compile("(?is)^.*</thought>");

	private final ChatModel chatModel;
	private final AiProperties properties;

	public SpringAiGateway(AiProperties properties) {
		this(properties, OpenAiChatModel.builder()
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

	SpringAiGateway(AiProperties properties, ChatModel chatModel) {
		this.properties = properties;
		this.chatModel = chatModel;
	}

	/** Not streamed: the free-tier model thinks for most of the wait, so there is little to show early (D26). */
	@Override
	public AiAnswer complete(AiRequest request, Consumer<String> onText) {
		String model = request.purpose() == Purpose.INSIGHT ? properties.effectiveInsightModel() : properties.chatModel();
		List<Message> messages = new ArrayList<>();
		messages.add(new SystemMessage(request.systemPrompt()));
		request.turns().forEach(turn -> messages.add(turn.role() == Role.USER
				? new UserMessage(turn.text()) : new AssistantMessage(turn.text())));
		Prompt prompt = new Prompt(messages, OpenAiChatOptions.builder().model(model).maxTokens(request.maxTokens()).build());
		long started = System.nanoTime();
		try {
			ChatResponse response = chatModel.call(prompt);
			Generation result = response == null ? null : response.getResult();
			// Thinking models spend part of the token budget on thinking; a cut-off answer is not an answer
			if (result != null && "length".equalsIgnoreCase(result.getMetadata().getFinishReason())) {
				throw new AiProviderException("truncated");
			}
			String text = result == null ? null : withoutThoughts(result.getOutput().getText());
			if (text == null || text.isBlank()) {
				throw new AiProviderException("empty_answer");
			}
			log.info("AI answer from {} in {} ms", model, elapsedMillis(started));
			Usage usage = response.getMetadata() == null ? null : response.getMetadata().getUsage();
			return new AiAnswer(text, model, usage == null ? null : usage.getPromptTokens(),
					usage == null ? null : usage.getCompletionTokens());
		} catch (AiProviderException ex) {
			log.warn("AI call to {} failed after {} ms: {}", model, elapsedMillis(started), ex.getReason());
			throw ex;
		} catch (RuntimeException ex) {
			RuntimeException mapped = map(ex);
			// The exception class tells a wrong model id from an outage; its message may echo the request, so it is not logged
			log.warn("AI call to {} failed after {} ms: {} ({})", model, elapsedMillis(started),
					mapped instanceof AiProviderException provider ? provider.getReason() : AiBusyException.CODE,
					rootCause(ex).getClass().getSimpleName());
			throw mapped;
		}
	}

	/**
	 * Gemma writes its reasoning as {@code <thought>...</thought>} into the answer; it is not for the reader and quotes
	 * the instructions. Everything up to the last closing tag is dropped, and reasoning that never ends leaves no answer.
	 */
	static String withoutThoughts(String text) {
		if (text == null) {
			return null;
		}
		String answer = UNTIL_THOUGHT_END.matcher(text).replaceFirst("");
		return THOUGHT.matcher(answer).replaceAll("").strip();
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
