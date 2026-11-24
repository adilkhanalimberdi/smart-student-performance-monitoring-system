package com.pm.course.backend.ai;

import com.pm.course.backend.exception.AiUnavailableException;

/** Used while no AI key or model is configured: every call fails with {@code AI_UNAVAILABLE}. */
public class DisabledAiGateway implements AiGateway {

	@Override
	public String complete(AiRequest request) {
		throw new AiUnavailableException();
	}

}
