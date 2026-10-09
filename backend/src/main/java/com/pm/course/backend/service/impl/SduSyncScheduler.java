package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.AcademicAlert;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.repository.SduAuthAttemptRepository;
import com.pm.course.backend.repository.SduConnectionRepository;
import com.pm.course.backend.repository.SduLoginCodeRepository;
import com.pm.course.backend.service.SduSyncService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;

/**
 * Nightly refresh of every student with a live SDU token, plus housekeeping of OAuth leftovers.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SduSyncScheduler {

	private static final int PARALLEL_SYNCS = 4;
	private static final Duration EXPIRY_WARNING = Duration.ofDays(3);
	private static final String EXPIRY_ALERT = "SDU_EXPIRING";

	private final SduSyncService sduSyncService;
	private final SduConnectionRepository sduConnectionRepository;
	private final SduAuthAttemptRepository sduAuthAttemptRepository;
	private final SduLoginCodeRepository sduLoginCodeRepository;
	private final AcademicAlertRepository academicAlertRepository;

	@Scheduled(cron = "${app.sdu.sync-cron}", zone = "${app.sdu.sync-zone}")
	public void syncAllConnectedStudents() {
		markExpiredConnections();

		List<SduConnection> connections = sduConnectionRepository
				.findByStatusAndExpiresAtAfter(SduConnectionStatus.CONNECTED, Instant.now());
		log.info("Nightly SDU sync of {} students started", connections.size());

		Semaphore permits = new Semaphore(PARALLEL_SYNCS);
		try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
			for (SduConnection connection : connections) {
				executor.submit(() -> {
					permits.acquireUninterruptibly();
					try {
						sduSyncService.sync(connection.getUserId(), SyncMode.FULL);
					} catch (RuntimeException e) {
						log.warn("Nightly SDU sync for student {} failed: {}", connection.getUserId(), e.getMessage());
					} finally {
						permits.release();
					}
				});
			}
		}

		warnAboutExpiringConnections();
		log.info("Nightly SDU sync finished");
	}

	@Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT5M")
	@Transactional
	public void deleteExpiredAuthState() {
		Instant cutoff = Instant.now().minus(Duration.ofHours(1));
		int attempts = sduAuthAttemptRepository.deleteExpiredBefore(cutoff);
		int codes = sduLoginCodeRepository.deleteExpiredBefore(cutoff);
		if (attempts + codes > 0) {
			log.debug("Deleted {} expired SDU auth attempts and {} login codes", attempts, codes);
		}
	}

	private void markExpiredConnections() {
		List<SduConnection> expired = sduConnectionRepository
				.findByStatusAndExpiresAtBetween(SduConnectionStatus.CONNECTED, Instant.EPOCH, Instant.now());
		expired.forEach(connection -> connection.setStatus(SduConnectionStatus.EXPIRED));
		sduConnectionRepository.saveAll(expired);
	}

	/**
	 * SDU tokens last 30 days and cannot be refreshed, so students are asked to sign in again in time.
	 */
	private void warnAboutExpiringConnections() {
		Instant now = Instant.now();
		for (SduConnection connection : sduConnectionRepository.findByStatusAndExpiresAtBetween(
				SduConnectionStatus.CONNECTED, now, now.plus(EXPIRY_WARNING))) {
			if (academicAlertRepository.existsByUserIdAndAlertTypeAndCreatedAtAfter(
					connection.getUserId(), EXPIRY_ALERT, now.minus(EXPIRY_WARNING))) {
				continue;
			}
			academicAlertRepository.save(AcademicAlert.builder()
					.userId(connection.getUserId())
					.relatedStudentId(connection.getUserId())
					.title("Your SDU connection expires soon")
					.message("Sign in with SDU again before it expires so your grades and absences keep updating.")
					.alertType(EXPIRY_ALERT)
					.severity("WARNING")
					.createdAt(now)
					.build());
		}
	}

}
