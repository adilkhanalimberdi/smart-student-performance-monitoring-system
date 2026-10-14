package com.pm.course.backend.model.enums;

import java.time.Duration;
import java.time.Instant;

/**
 * FULL fetches every period and the transcript; QUICK only the current period.
 */
public enum SyncMode {
	FULL,
	QUICK;

	private static final Duration FULL_SYNC_AFTER = Duration.ofDays(7);

	/**
	 * A full sync is due on the first sync, once a week, and after a sync that left something out.
	 */
	public static SyncMode next(Instant lastSyncAt, SyncStatus lastSyncStatus, Instant now) {
		if (lastSyncAt == null || lastSyncStatus != SyncStatus.SUCCESS || lastSyncAt.isBefore(now.minus(FULL_SYNC_AFTER))) {
			return FULL;
		}
		return QUICK;
	}
}
