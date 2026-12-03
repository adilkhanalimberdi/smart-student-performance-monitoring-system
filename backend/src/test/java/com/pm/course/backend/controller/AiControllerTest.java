package com.pm.course.backend.controller;

import com.pm.course.backend.ai.AiProperties;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AiControllerTest {

	private MockMvc mockMvc(AiProperties properties) {
		return MockMvcBuilders.standaloneSetup(new AiController(properties)).build();
	}

	@Test
	void withoutAKeyEveryAiFeatureIsHidden() throws Exception {
		mockMvc(new AiProperties("", "", "", "", true, true, null, null, null, null, null))
				.perform(get("/ai/status"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.data.isEnabled").value(false))
				.andExpect(jsonPath("$.data.isInsightsEnabled").value(false))
				.andExpect(jsonPath("$.data.isChatEnabled").value(false))
				.andExpect(jsonPath("$.data.provider").doesNotExist());
	}

	@Test
	void eachFeatureFollowsItsReleaseFlag() throws Exception {
		mockMvc(new AiProperties("key", "", "gemini-4-hydrogen", "", true, false, null, null, null, null, null))
				.perform(get("/ai/status"))
				.andExpect(jsonPath("$.data.isEnabled").value(true))
				.andExpect(jsonPath("$.data.isInsightsEnabled").value(true))
				.andExpect(jsonPath("$.data.isChatEnabled").value(false))
				.andExpect(jsonPath("$.data.provider").value("GEMINI"))
				.andExpect(jsonPath("$.data.fallbackProvider").doesNotExist());
	}

	@Test
	void theNoticeNamesClaudeAndTheProviderBehindIt() throws Exception {
		mockMvc(new AiProperties("key", "", "gemini-4-hydrogen", "", true, true, null, null, null, null,
				new AiProperties.Claude("claude-key", "", "", "", null, null, "")))
				.perform(get("/ai/status"))
				.andExpect(jsonPath("$.data.provider").value("CLAUDE"))
				.andExpect(jsonPath("$.data.fallbackProvider").value("GEMINI"));
	}

}
