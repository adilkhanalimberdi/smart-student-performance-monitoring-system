package com.pm.course.backend.ai;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.Timeout;
import com.anthropic.core.http.StreamResponse;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicIoException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.OverloadedException;
import com.anthropic.errors.PermissionDeniedException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.errors.UnauthorizedException;
import com.anthropic.helpers.BetaMessageAccumulator;
import com.anthropic.models.ErrorType;
import com.anthropic.models.beta.AnthropicBeta;
import com.anthropic.models.beta.messages.BetaCacheControlEphemeral;
import com.anthropic.models.beta.messages.BetaMessage;
import com.anthropic.models.beta.messages.BetaOutputConfig;
import com.anthropic.models.beta.messages.BetaRawMessageStreamEvent;
import com.anthropic.models.beta.messages.BetaStopReason;
import com.anthropic.models.beta.messages.BetaTextBlockParam;
import com.anthropic.models.beta.messages.BetaUsage;
import com.anthropic.models.beta.messages.MessageCreateParams;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import lombok.extern.slf4j.Slf4j;

import java.io.InterruptedIOException;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.stream.Collectors;

/**
 * Claude through Anthropic's own SDK (D29). Answers are streamed, so the reader sees the first words at once. Logs
 * model, latency, token counts and outcome only; prompts and answers never reach the log (D6).
 */
@Slf4j
public class ClaudeGateway implements AiGateway {

	private static final Duration RETRY_AFTER_RATE_LIMIT = Duration.ofMinutes(1);

	private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(10);
	private static final Duration IDLE_TIMEOUT = Duration.ofSeconds(45);

	private final AnthropicClient client;
	private final AiProperties.Claude properties;

	public ClaudeGateway(AiProperties.Claude properties) {
		this.properties = properties;
		AnthropicOkHttpClient.Builder builder = AnthropicOkHttpClient.builder()
				.apiKey(properties.apiKey())
				// The total time is for the whole answer; silence is noticed sooner, so an outage reaches the fallback quickly
				.timeout(Timeout.builder().connect(CONNECT_TIMEOUT).read(IDLE_TIMEOUT).request(properties.timeout()).build())
				// One retry rides out a blip; a longer outage is what the fallback provider is for
				.maxRetries(1);
		if (!properties.baseUrl().isEmpty()) {
			builder.baseUrl(properties.baseUrl());
		}
		this.client = builder.build();
	}

	@Override
	public AiAnswer complete(AiRequest request, Consumer<String> onText) {
		long started = System.nanoTime();
		try {
			BetaMessage message = stream(request, onText);
			AiAnswer answer = toAnswer(message);
			BetaUsage usage = message.usage();
			log.info("AI answer from {} in {} ms ({} tokens in, {} of them cached, {} out)", answer.model(), elapsedMillis(started),
					answer.inputTokens(), usage.cacheReadInputTokens().orElse(0L), answer.outputTokens());
			return answer;
		} catch (AiProviderException ex) {
			log.warn("AI call to {} failed after {} ms: {}", properties.model(), elapsedMillis(started), ex.getReason());
			throw ex;
		} catch (AnthropicException ex) {
			RuntimeException mapped = map(ex);
			// The exception class tells a wrong model id from an outage; its message may echo the request, so it is not logged
			log.warn("AI call to {} failed after {} ms: {} ({})", properties.model(), elapsedMillis(started),
					mapped instanceof AiProviderException provider ? provider.getReason() : AiBusyException.CODE,
					ex.getClass().getSimpleName());
			throw mapped;
		} catch (RuntimeException ex) {
			// Such as a stream that ended before the answer did: an outage for the caller, so the fallback is asked
			log.warn("AI call to {} failed after {} ms: provider_error ({})", properties.model(), elapsedMillis(started),
					ex.getClass().getSimpleName());
			throw new AiProviderException("provider_error");
		}
	}

	private BetaMessage stream(AiRequest request, Consumer<String> onText) {
		BetaMessageAccumulator accumulator = BetaMessageAccumulator.create();
		StringBuilder written = new StringBuilder();
		try (StreamResponse<BetaRawMessageStreamEvent> response = client.beta().messages().createStreaming(params(request))) {
			response.stream().forEach(event -> {
				accumulator.accumulate(event);
				event.contentBlockDelta().flatMap(delta -> delta.delta().text()).ifPresent(text -> {
					written.append(text.text());
					onText.accept(written.toString());
				});
			});
		}
		return accumulator.message();
	}

	private MessageCreateParams params(AiRequest request) {
		String effort = request.purpose() == Purpose.INSIGHT ? properties.insightEffort() : properties.chatEffort();
		BetaCacheControlEphemeral cached = BetaCacheControlEphemeral.builder().build();
		MessageCreateParams.Builder params = MessageCreateParams.builder()
				.model(properties.model())
				.maxTokens(properties.maxTokens())
				.outputConfig(BetaOutputConfig.builder().effort(BetaOutputConfig.Effort.of(effort)).build())
				// The instructions and the student's data repeat in every question of a conversation, so both they and
				// the conversation so far are read from the prompt cache
				.systemOfBetaTextBlockParams(List.of(BetaTextBlockParam.builder().text(request.systemPrompt()).cacheControl(cached).build()))
				.cacheControl(cached);
		// A question the safety classifiers decline by mistake is answered by another Claude model; Haiku has none
		if (!properties.model().startsWith("claude-haiku")) {
			params.addBeta(AnthropicBeta.SERVER_SIDE_FALLBACK_2026_07_01).fallbacksDefault();
		}
		request.turns().forEach(turn -> {
			if (turn.role() == Role.USER) {
				params.addUserMessage(turn.text());
			} else {
				params.addAssistantMessage(turn.text());
			}
		});
		return params.build();
	}

	private static AiAnswer toAnswer(BetaMessage message) {
		BetaStopReason stopReason = message.stopReason().orElse(null);
		if (BetaStopReason.REFUSAL.equals(stopReason)) {
			throw new AiProviderException(AiProviderException.REFUSED);
		}
		// Thinking counts towards the limit too; a cut-off answer is not an answer
		if (BetaStopReason.MAX_TOKENS.equals(stopReason) || BetaStopReason.MODEL_CONTEXT_WINDOW_EXCEEDED.equals(stopReason)) {
			throw new AiProviderException("truncated");
		}
		String text = message.content().stream()
				.flatMap(block -> block.text().stream())
				.map(block -> block.text())
				.collect(Collectors.joining());
		if (text.isBlank()) {
			throw new AiProviderException("empty_answer");
		}
		BetaUsage usage = message.usage();
		long input = usage.inputTokens() + usage.cacheReadInputTokens().orElse(0L) + usage.cacheCreationInputTokens().orElse(0L);
		return new AiAnswer(text, message.model().asString(), Math.toIntExact(input), Math.toIntExact(usage.outputTokens()));
	}

	/** Turns Anthropic's errors into our two AI errors; the provider's message is not kept. */
	static RuntimeException map(AnthropicException ex) {
		if (ex instanceof RateLimitException || ex instanceof OverloadedException) {
			return new AiBusyException(RETRY_AFTER_RATE_LIMIT);
		}
		if (ex instanceof UnauthorizedException || ex instanceof PermissionDeniedException) {
			return new AiProviderException("unauthorized");
		}
		// An error in the middle of a stream has no HTTP status of its own, only a type
		if (ex instanceof AnthropicServiceException service) {
			Optional<ErrorType> type = service.type();
			if (type.filter(t -> t.equals(ErrorType.RATE_LIMIT_ERROR) || t.equals(ErrorType.OVERLOADED_ERROR)).isPresent()) {
				return new AiBusyException(RETRY_AFTER_RATE_LIMIT);
			}
			return new AiProviderException("provider_error");
		}
		if (ex instanceof AnthropicIoException) {
			for (Throwable cause = ex; cause != null; cause = cause.getCause()) {
				if (cause instanceof InterruptedIOException) {
					return new AiProviderException("timeout");
				}
			}
		}
		return new AiProviderException("provider_error");
	}

	private static long elapsedMillis(long startedNanos) {
		return Duration.ofNanos(System.nanoTime() - startedNanos).toMillis();
	}

}
