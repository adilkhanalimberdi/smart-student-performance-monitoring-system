package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

/**
 * A user's Telegram chat for notifications. While linking, only the hash of the one-time code is set; once the user
 * pressed Start in the bot, the chat id is.
 */
@Entity
@Table(name = "telegram_links")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class TelegramLink {

	@Id
	@Column(name = "user_id")
	private UUID userId;

	@Column(name = "chat_id", unique = true)
	private Long chatId;

	@Column(name = "link_code_hash", length = 64, unique = true)
	private String linkCodeHash;

	@Column(name = "link_code_expires_at")
	private Instant linkCodeExpiresAt;

	@Column(name = "connected_at")
	private Instant connectedAt;

	@CreatedDate
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public boolean isConnected() {
		return chatId != null;
	}

}
