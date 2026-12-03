package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * The student's SDU Platform access token. The token is stored encrypted and never leaves the server.
 */
@Entity
@Table(name = "sdu_connections")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SduConnection {

	@Id
	@Column(name = "user_id")
	private UUID userId;

	@OneToOne(fetch = FetchType.LAZY)
	@MapsId
	@JoinColumn(name = "user_id")
	private User user;

	@Column(name = "access_token_enc", columnDefinition = "TEXT")
	private String accessTokenEnc;

	@Column(length = 512)
	private String scope;

	@Column(name = "expires_at")
	private Instant expiresAt;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 32)
	private SduConnectionStatus status;

	@Column(name = "connected_at", nullable = false)
	private Instant connectedAt;

	@Column(name = "last_sync_at")
	private Instant lastSyncAt;

	/**
	 * The last time a run finished with no dataset left failing. Unlike {@link #lastSyncAt}, a run that
	 * leaves something broken never moves this forward.
	 */
	@Column(name = "last_success_at")
	private Instant lastSuccessAt;

	@Enumerated(EnumType.STRING)
	@Column(name = "last_sync_status", length = 32)
	private SyncStatus lastSyncStatus;

	@Column(name = "last_sync_error", length = 1024)
	private String lastSyncError;

	/**
	 * Comma-separated names of the datasets the last sync could not refresh.
	 */
	@Column(name = "last_sync_failed", length = 255)
	private String lastSyncFailed;

	/**
	 * How far ahead an expiring SDU access is flagged, so the student can sign in again before syncs stop.
	 */
	public static final Duration EXPIRES_SOON_WINDOW = Duration.ofDays(3);

	/** How far ahead admins see access ending (US20): earlier than the student's own reminder, so they can act. */
	public static final Duration MONITORING_WINDOW = Duration.ofDays(7);

	public boolean isUsable(Instant now) {
		return status == SduConnectionStatus.CONNECTED
				&& accessTokenEnc != null
				&& (expiresAt == null || expiresAt.isAfter(now));
	}

	public boolean expiresSoon(Instant now) {
		return expiresWithin(EXPIRES_SOON_WINDOW, now);
	}

	public boolean expiresWithin(Duration window, Instant now) {
		return status == SduConnectionStatus.CONNECTED && expiresAt != null
				&& expiresAt.isAfter(now) && expiresAt.isBefore(now.plus(window));
	}

}
