package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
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

	@CreatedDate
	@Column(name = "accepted_at", nullable = false, updatable = false)
	private Instant acceptedAt;

}
