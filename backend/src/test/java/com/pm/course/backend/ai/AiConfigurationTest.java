package com.pm.course.backend.ai;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class AiConfigurationTest {

	private final AiConfiguration configuration = new AiConfiguration();

	private AiProperties props(String key, String baseUrl, String model) {
		return new AiProperties(key, baseUrl, model, "", null, null, null, null, null);
	}

	@Test
	void withoutKeyOrModelAiIsOff() {
		assertThat(configuration.aiGateway(props("", "", "gemini-4-hydrogen"))).isInstanceOf(DisabledAiGateway.class);
	}

	@Test
	void aMistypedBaseUrlTurnsAiOffInsteadOfStoppingTheApplication() {
		assertThat(configuration.aiGateway(props("key", "https://example.com/v1 broken", "m"))).isInstanceOf(DisabledAiGateway.class);
		assertThat(configuration.aiGateway(props("key", "example.com/v1", "m"))).isInstanceOf(DisabledAiGateway.class);
	}

	@Test
	void aValidConfigurationTurnsAiOn() {
		assertThat(configuration.aiGateway(props("key", "", "gemini-4-hydrogen"))).isInstanceOf(SpringAiGateway.class);
	}

}
