package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Short-lived one-time code that the SPA exchanges for our own JWT pair after the SDU callback.
 */
@Entity
@Table(name = "sdu_login_codes")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SduLoginCode {

	@Id
	@Column(name = "code_hash", length = 64)
	private String codeHash;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	@Column(name = "consumed_at")
	private Instant consumedAt;

}
