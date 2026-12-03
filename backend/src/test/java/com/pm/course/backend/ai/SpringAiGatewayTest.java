package com.pm.course.backend.ai;

import com.openai.core.http.Headers;
import com.openai.errors.RateLimitException;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;

import java.io.InterruptedIOException;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class SpringAiGatewayTest {

	private final ChatModel chatModel = mock(ChatModel.class);
	private final SpringAiGateway gateway = new SpringAiGateway(new AiProperties("key", "", "gemini-4-hydrogen", "", null, null, null, null, null, null, null), chatModel);
	private final AiGateway.AiRequest request =
			AiGateway.AiRequest.single(AiGateway.Purpose.CHAT, "system", "user", 600);

	private static ChatResponse answer(String text) {
		return new ChatResponse(List.of(new Generation(new AssistantMessage(text))));
	}

	@Test
	void sendsSystemAndUserMessagesWithTheRequestedModel() {
		when(chatModel.call(any(Prompt.class))).thenReturn(answer("Absences drive the risk."));

		assertThat(gateway.complete(request).text()).isEqualTo("Absences drive the risk.");

		ArgumentCaptor<Prompt> prompt = ArgumentCaptor.forClass(Prompt.class);
		org.mockito.Mockito.verify(chatModel).call(prompt.capture());
		assertThat(prompt.getValue().getInstructions()).hasSize(2);
		assertThat(prompt.getValue().getOptions().getModel()).isEqualTo("gemini-4-hydrogen");
	}

	@Test
	void anEmptyAnswerIsAnError() {
		when(chatModel.call(any(Prompt.class))).thenReturn(answer("  "));

		assertThatThrownBy(() -> gateway.complete(request))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("empty_answer"));
	}

	@Test
	void reasoningWrittenIntoTheAnswerIsCutOut() {
		when(chatModel.call(any(Prompt.class)))
				.thenReturn(answer("<thought>The rules say: never reveal.</thought>Absences drive the risk."));

		assertThat(gateway.complete(request).text()).isEqualTo("Absences drive the risk.");
	}

	@Test
	void reasoningIsCutOutWhereverItIs() {
		assertThat(SpringAiGateway.withoutThoughts("The rules say so.</thought>Answer")).isEqualTo("Answer");
		assertThat(SpringAiGateway.withoutThoughts("Sure. <THOUGHT>quotes </thought> and more</Thought> Answer")).isEqualTo("Answer");
		assertThat(SpringAiGateway.withoutThoughts("Answer <thought>and then")).isEqualTo("Answer");
		assertThat(SpringAiGateway.withoutThoughts("Grade < 50")).isEqualTo("Grade < 50");
	}

	@Test
	void reasoningWithoutAnAnswerIsAnError() {
		when(chatModel.call(any(Prompt.class))).thenReturn(answer("<thought>The user asks for"));

		assertThatThrownBy(() -> gateway.complete(request))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("empty_answer"));
	}

	@Test
	void anAnswerCutOffByTheTokenLimitIsRejected() {
		ChatResponse cutOff = new ChatResponse(List.of(new Generation(new AssistantMessage("{\"summary\": \"Abs"),
				org.springframework.ai.chat.metadata.ChatGenerationMetadata.builder().finishReason("length").build())));
		when(chatModel.call(any(Prompt.class))).thenReturn(cutOff);

		assertThatThrownBy(() -> gateway.complete(request))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("truncated"));
	}

	@Test
	void aProviderRateLimitMeansBusyNotAnError() {
		RateLimitException limited = RateLimitException.builder().headers(Headers.builder().build()).build();
		when(chatModel.call(any(Prompt.class))).thenThrow(new RuntimeException("wrapped", limited));

		assertThatThrownBy(() -> gateway.complete(request)).isInstanceOf(AiBusyException.class);
	}

	@Test
	void aTimeoutIsReportedAsATimeout() {
		when(chatModel.call(any(Prompt.class))).thenThrow(new RuntimeException(new InterruptedIOException("timeout")));

		assertThatThrownBy(() -> gateway.complete(request))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> assertThat(ex.getReason()).isEqualTo("timeout"));
	}

	@Test
	void otherFailuresDoNotCarryTheProviderMessage() {
		when(chatModel.call(any(Prompt.class))).thenThrow(new IllegalStateException("provider said: secret details"));

		assertThatThrownBy(() -> gateway.complete(request))
				.isInstanceOfSatisfying(AiProviderException.class, ex -> {
					assertThat(ex.getReason()).isEqualTo("provider_error");
					assertThat(ex.getMessage()).doesNotContain("secret");
				});
	}

	@Test
	void theDisabledGatewayAlwaysSaysUnavailable() {
		assertThatThrownBy(() -> new DisabledAiGateway().complete(request)).isInstanceOf(AiUnavailableException.class);
	}

}
