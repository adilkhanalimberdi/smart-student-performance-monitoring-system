package com.pm.course.backend.ai.chat;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Limits of the assistant chat (AI_ASSISTANT section 3).
 *
 * @param maxHistoryMessages   earlier messages of the conversation sent with a question
 * @param maxTokens            longest answer, thinking included for thinking models
 * @param studentDailyQuestions questions a student may ask per day (Asia/Almaty)
 * @param advisorDailyQuestions questions an advisor may ask per day
 * @param totalDailyQuestions   chat questions of all users together per day; about that many, since users asking at
 *                              the same moment are counted one after another
 */
@ConfigurationProperties(prefix = "app.assistant")
public record AssistantProperties(Integer maxHistoryMessages, Integer maxTokens, Integer studentDailyQuestions,
								  Integer advisorDailyQuestions, Integer totalDailyQuestions) {

	public AssistantProperties {
		if (maxHistoryMessages == null || maxHistoryMessages < 0) {
			maxHistoryMessages = 20;
		}
		if (maxTokens == null || maxTokens < 1) {
			maxTokens = 2500;
		}
		if (studentDailyQuestions == null || studentDailyQuestions < 1) {
			studentDailyQuestions = 40;
		}
		if (advisorDailyQuestions == null || advisorDailyQuestions < 1) {
			advisorDailyQuestions = 150;
		}
		if (totalDailyQuestions == null || totalDailyQuestions < 1) {
			totalDailyQuestions = 500;
		}
	}

}
