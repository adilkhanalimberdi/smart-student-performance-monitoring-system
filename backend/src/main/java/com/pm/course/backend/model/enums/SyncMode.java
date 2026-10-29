package com.pm.course.backend.model.enums;

import java.time.Duration;
import java.time.Instant;

/**
 * FULL fetches every period and the transcript; QUICK only the current period; RETRY_FAILED refetches only
 * the datasets (and, for grades/attendance, only the periods) that failed last time.
 */
public enum SyncMode {
	FULL,
	QUICK,
	RETRY_FAILED;

	private static final Duration FULL_SYNC_AFTER = Duration.ofDays(7);

	/**
	 * A full sync is due on the first sync and once a week. Otherwise a sync that left something failing
	 * only retries what failed; a clean connection gets the cheap quick sync.
	 */
	public static SyncMode next(Instant lastSuccessAt, boolean anyDatasetFailed, Instant now) {
		if (lastSuccessAt == null || lastSuccessAt.isBefore(now.minus(FULL_SYNC_AFTER))) {
			return FULL;
		}
		if (anyDatasetFailed) {
			return RETRY_FAILED;
		}
		return QUICK;
	}
}
