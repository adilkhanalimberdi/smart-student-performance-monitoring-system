package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import java.util.function.Consumer;

/**
 * Asks the second provider when the first one is down, slow or at its limit (D29). A refusal is an answer, not an
 * outage: it is never taken to another model to get around it.
 */
@Slf4j
@RequiredArgsConstructor
public class FallbackAiGateway implements AiGateway {

	private final AiGateway primary;
	private final AiGateway fallback;

	@Override
	public AiAnswer complete(AiRequest request, Consumer<String> onText) {
		try {
			return primary.complete(request, onText);
		} catch (AiProviderException ex) {
			if (AiProviderException.REFUSED.equals(ex.getReason())) {
				throw ex;
			}
			log.warn("Primary AI provider failed ({}), asking the fallback", ex.getReason());
		} catch (AiBusyException ex) {
			log.warn("Primary AI provider is busy, asking the fallback");
		}
		// The reader may have seen part of the first provider's answer; the new one starts from nothing
		onText.accept("");
		return fallback.complete(request, onText);
	}

}
