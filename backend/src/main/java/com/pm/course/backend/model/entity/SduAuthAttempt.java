package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

/**
 * One "Connect SDU" authorization attempt: hashed state, PKCE verifier and the browser it belongs to.
 */
@Entity
@Table(name = "sdu_auth_attempts")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SduAuthAttempt {

	@Id
	@Column(name = "state_hash", length = 64)
	private String stateHash;

	@Column(name = "browser_binding_hash", nullable = false, length = 64)
	private String browserBindingHash;

	@Column(name = "code_verifier", nullable = false, length = 128)
	private String codeVerifier;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	@Column(name = "expires_at", nullable = false)
	private Instant expiresAt;

	@Column(name = "consumed_at")
	private Instant consumedAt;

}
