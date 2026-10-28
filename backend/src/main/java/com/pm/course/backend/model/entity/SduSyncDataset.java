package com.pm.course.backend.model.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * What happened the last time we tried to refresh one dataset of one student from SDU. A missing row
 * means the dataset was never synced, which {@link com.pm.course.backend.model.enums.SyncMode#next} treats
 * the same as a connection with no {@code lastSuccessAt}: the next sync is FULL.
 */
@Entity
@Table(name = "sdu_sync_datasets")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SduSyncDataset {

	@EmbeddedId
	private SduSyncDatasetId id;

	@Column(name = "last_attempt_at")
	private Instant lastAttemptAt;

	@Column(name = "last_success_at")
	private Instant lastSuccessAt;

	@Column(name = "error_code", length = 64)
	private String errorCode;

	@Column(name = "error_message", length = 1024)
	private String errorMessage;

	/**
	 * Comma-separated "{year}-{term}" periods that failed, grades/attendance only. Null when the dataset
	 * succeeded, or when the failure was not period-specific (e.g. the periods call itself failed), in which
	 * case a retry refetches every period SDU currently offers.
	 */
	@Column(name = "failed_periods", length = 512)
	private String failedPeriods;

	@Column(name = "consecutive_failures", nullable = false)
	private int consecutiveFailures;

}
