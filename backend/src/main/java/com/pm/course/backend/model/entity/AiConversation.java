package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

/** An assistant chat of one user (a student about themselves, or an advisor about one assigned student). */
@Entity
@Table(name = "ai_conversations")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class AiConversation {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	/** Who chats. */
	@Column(name = "owner_id", nullable = false)
	private UUID ownerId;

	/** Whom the chat is about. */
	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	/** The first question, shortened. */
	@Column(nullable = false, length = 160)
	private String title;

	@CreatedDate
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

}
