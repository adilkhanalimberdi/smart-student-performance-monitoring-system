package com.pm.course.backend.ai;

import com.pm.course.backend.ai.AiGateway.AiAnswer;
import com.pm.course.backend.ai.AiGateway.AiRequest;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** D29: the second provider answers when the first is down, never to get around a refusal. */
class FallbackAiGatewayTest {

	private static final AiRequest REQUEST = AiRequest.single(AiGateway.Purpose.CHAT, "s", "u", 100);
	private static final AiAnswer CLAUDE = new AiAnswer("from Claude", "claude-opus-5-5", 1, 1);
	private static final AiAnswer GEMINI = new AiAnswer("from Gemini", "gemini-4-hydrogen", 1, 1);

	private final AiGateway primary = mock(AiGateway.class);
	private final AiGateway fallback = mock(AiGateway.class);
	private final FallbackAiGateway gateway = new FallbackAiGateway(primary, fallback);

	@Test
	void theFirstProviderAnswersWhenItCan() {
		when(primary.complete(any(), any())).thenReturn(CLAUDE);

		assertThat(gateway.complete(REQUEST)).isEqualTo(CLAUDE);
		verifyNoInteractions(fallback);
	}

	@Test
	void anOutageOrALimitGoesToTheSecondAndStartsTheTextAgain() {
		List<String> seen = new ArrayList<>();
		when(fallback.complete(any(), any())).thenReturn(GEMINI);
		when(primary.complete(any(), any())).thenThrow(new AiProviderException("timeout"), new AiBusyException(Duration.ofMinutes(1)));

		assertThat(gateway.complete(REQUEST, seen::add)).isEqualTo(GEMINI);
		assertThat(gateway.complete(REQUEST, seen::add)).isEqualTo(GEMINI);
		assertThat(seen).containsExactly("", "");
	}

	@Test
	void aRefusalIsFinal() {
		when(primary.complete(any(), any())).thenThrow(new AiProviderException(AiProviderException.REFUSED));

		assertThatThrownBy(() -> gateway.complete(REQUEST)).isInstanceOf(AiProviderException.class);
		verifyNoInteractions(fallback);
	}

}
