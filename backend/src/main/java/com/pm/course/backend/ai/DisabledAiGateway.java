package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiUnavailableException;

import java.util.function.Consumer;

/** Used while no AI key or model is configured: every call fails with {@code AI_UNAVAILABLE}. */
public class DisabledAiGateway implements AiGateway {

	@Override
	public AiAnswer complete(AiRequest request, Consumer<String> onText) {
		throw new AiUnavailableException();
	}

}
