package com.pm.course.backend.integration.telegram.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * The parts of a Telegram update the bot reads: a message (/start, /stop) and the user blocking or unblocking the bot.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record TelegramUpdate(
		@JsonProperty("update_id") long updateId,
		Message message,
		@JsonProperty("my_chat_member") ChatMemberUpdate myChatMember
) {

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record Message(Chat chat, String text) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record Chat(long id, String type) {

		public boolean isPrivate() {
			return "private".equals(type);
		}

	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record ChatMemberUpdate(Chat chat, @JsonProperty("new_chat_member") ChatMember newChatMember) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record ChatMember(String status) {

		/** The user blocked the bot or deleted the chat with it. */
		public boolean hasLeft() {
			return "kicked".equals(status) || "left".equals(status);
		}

	}

}
