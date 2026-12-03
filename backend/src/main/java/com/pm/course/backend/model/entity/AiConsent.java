package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

/** The user read the assistant notice (D6); kept apart from the user, which holds identity only. */
@Entity
@Table(name = "ai_consents")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class AiConsent {

	@Id
	@Column(name = "user_id")
	private UUID userId;

	/** The notice names who receives what; a changed notice is accepted again. */
	@Column(name = "notice_version", nullable = false)
	private int noticeVersion;

	/** When the current version was accepted. */
	@LastModifiedDate
	@Column(name = "accepted_at", nullable = false)
	private Instant acceptedAt;

}
