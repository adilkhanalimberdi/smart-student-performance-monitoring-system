package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

/** One message of an assistant chat. An assistant answer is PENDING while the model writes it. */
@Entity
@Table(name = "ai_messages")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class AiMessage {

	public enum Role { USER, ASSISTANT }

	public enum Status { PENDING, COMPLETE, FAILED }

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "conversation_id", nullable = false)
	private UUID conversationId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 16)
	private Role role;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String content;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 16)
	private Status status;

	@Column(length = 128)
	private String model;

	/** What the answer cost; null for questions, or when the provider did not say. */
	@Column(name = "input_tokens")
	private Integer inputTokens;

	@Column(name = "output_tokens")
	private Integer outputTokens;

	/** Sent by the client with a question, so a repeated request does not store it twice. */
	@Column(name = "client_message_id")
	private UUID clientMessageId;

	/** Counts Try again on an answer, so a late result of an earlier attempt cannot overwrite the current one. */
	@Builder.Default
	@Column(nullable = false)
	private int attempt = 1;

	@CreatedDate
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	/** When the current attempt started or ended; an answer is judged lost by this, not by createdAt. */
	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

}
