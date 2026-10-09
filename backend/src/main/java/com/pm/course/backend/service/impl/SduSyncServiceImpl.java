package com.pm.course.backend.service.impl;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.SduApiException;
import com.pm.course.backend.integration.sdu.SduDataMapper;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.integration.sdu.dto.*;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.util.AcademicPeriod;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class SduSyncServiceImpl implements SduSyncService {

	private final SduApiClient sduApiClient;
	private final TokenCipher tokenCipher;
	private final SduProperties sduProperties;
	private final TransactionTemplate transactionTemplate;
	private final RiskService riskService;
	private final AdvisorProvisioner advisorProvisioner;
	private final SduConnectionRepository sduConnectionRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final StudentGradeRepository studentGradeRepository;
	private final StudentAttendanceRepository studentAttendanceRepository;
	private final ScheduleEntryRepository scheduleEntryRepository;
	private final CurriculumCourseRepository curriculumCourseRepository;
	private final TranscriptRecordRepository transcriptRecordRepository;

	private final Set<UUID> inProgress = ConcurrentHashMap.newKeySet();

	@Override
	@Async
	public void syncAsync(UUID studentId, SyncMode mode) {
		try {
			sync(studentId, mode);
		} catch (SduConnectionException e) {
			log.info("Background SDU sync for student {} skipped: {}", studentId, e.getMessage());
		} catch (RuntimeException e) {
			log.error("Background SDU sync for student {} failed", studentId, e);
		}
	}

	@Override
	public SyncResult syncOnDemand(UUID studentId) {
		SduConnection connection = sduConnectionRepository.findById(studentId)
				.orElseThrow(() -> new SduConnectionException(HttpStatus.CONFLICT, "sdu_not_connected", "SDU is not connected"));
		// Refreshing is meant to be invisible: if the data is fresh or a sync is already running,
		// report the current state instead of failing
		Instant lastSync = connection.getLastSyncAt();
		if (lastSync != null && lastSync.plus(sduProperties.manualSyncCooldown()).isAfter(Instant.now())) {
			return currentState(connection);
		}
		if (inProgress.contains(studentId)) {
			return currentState(connection);
		}
		try {
			return sync(studentId, SyncMode.QUICK);
		} catch (SduConnectionException e) {
			if ("sync_in_progress".equals(e.getCode())) {
				return currentState(connection);
			}
			throw e;
		}
	}

	private static SyncResult currentState(SduConnection connection) {
		SyncStatus status = connection.getLastSyncStatus() != null ? connection.getLastSyncStatus() : SyncStatus.SUCCESS;
		return new SyncResult(status, List.of(), connection.getLastSyncAt());
	}

	@Override
	public SyncResult sync(UUID studentId, SyncMode mode) {
		if (!inProgress.add(studentId)) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sync_in_progress", "A sync is already running");
		}
		try {
			return doSync(studentId, mode);
		} finally {
			inProgress.remove(studentId);
		}
	}

	private SyncResult doSync(UUID studentId, SyncMode mode) {
		SduConnection connection = sduConnectionRepository.findById(studentId)
				.orElseThrow(() -> new SduConnectionException(HttpStatus.CONFLICT, "sdu_not_connected", "SDU is not connected"));
		if (!connection.isUsable(Instant.now())) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sdu_reconnect_required",
					"The SDU connection has expired, sign in with SDU again");
		}

		String token = tokenCipher.decrypt(connection.getAccessTokenEnc());
		List<String> warnings = new ArrayList<>();
		int attempted = 0;
		int failed = 0;

		log.info("SDU {} sync started for student {}", mode, studentId);
		try {
			for (Step step : steps(mode)) {
				attempted++;
				try {
					step.run(studentId, token);
				} catch (SduApiException e) {
					handleStepFailure(studentId, step.name(), e);
					failed++;
					warnings.add(step.name() + ": " + describe(e));
				}
			}
		} catch (FatalSyncException e) {
			markConnection(studentId, e.status, SyncStatus.FAILED, e.getMessage());
			log.warn("SDU sync for student {} aborted: {}", studentId, e.getMessage());
			return new SyncResult(SyncStatus.FAILED, List.of(e.getMessage()), Instant.now());
		}

		riskService.recalculate(studentId);

		SyncStatus status = failed == 0 ? SyncStatus.SUCCESS : (failed < attempted ? SyncStatus.PARTIAL : SyncStatus.FAILED);
		markConnection(studentId, null, status, warnings.isEmpty() ? null : String.join("; ", warnings));
		log.info("SDU {} sync finished for student {} with status {}", mode, studentId, status);
		return new SyncResult(status, List.copyOf(warnings), Instant.now());
	}

	private List<Step> steps(SyncMode mode) {
		List<Step> steps = new ArrayList<>();
		steps.add(new Step("profile", this::syncAcademicProfile));
		if (mode == SyncMode.FULL) {
			steps.add(new Step("grades", this::syncAllGrades));
			steps.add(new Step("attendance", this::syncAllAttendance));
			steps.add(new Step("transcript", this::syncTranscript));
			steps.add(new Step("curriculum", this::syncCurriculum));
		} else {
			steps.add(new Step("current term", this::syncCurrentPeriod));
		}
		steps.add(new Step("schedule", this::syncSchedule));
		return steps;
	}

	private void syncAcademicProfile(UUID studentId, String token) {
		SduAcademicProfile academic = sduApiClient.getAcademicProfile(token);
		transactionTemplate.executeWithoutResult(tx -> studentProfileRepository.findById(studentId).ifPresent(profile -> {
			SduDataMapper.applyAcademicProfile(profile, academic);
			// An admin's choice is never overridden; students without an advisor get the one SDU names (created if new)
			if (profile.getAdvisor() == null) {
				advisorProvisioner.findOrCreate(profile.getSduAdvisorName()).ifPresent(profile::setAdvisor);
			}
			studentProfileRepository.save(profile);
		}));
	}

	private void syncAllGrades(UUID studentId, String token) {
		List<StudentGrade> grades = SduDataMapper.grades(studentId, sduApiClient.getGrades(token, null, null));
		transactionTemplate.executeWithoutResult(tx -> {
			studentGradeRepository.deleteByStudentId(studentId);
			studentGradeRepository.saveAll(grades);
		});
	}

	private void syncAllAttendance(UUID studentId, String token) {
		List<StudentAttendance> attendance = SduDataMapper.attendance(studentId, sduApiClient.getAttendance(token, null, null));
		transactionTemplate.executeWithoutResult(tx -> {
			studentAttendanceRepository.deleteByStudentId(studentId);
			studentAttendanceRepository.saveAll(attendance);
		});
	}

	/**
	 * Grades and absences of the latest period SDU offers only; older periods rarely change.
	 */
	private void syncCurrentPeriod(UUID studentId, String token) {
		SduPeriodsResponse periods = sduApiClient.getGradePeriods(token);
		Optional<AcademicPeriod> latest = AcademicPeriod.latest(Optional.ofNullable(periods.periods()).orElse(List.of()).stream()
				.filter(Objects::nonNull)
				.filter(p -> p.year() != null && p.term() != null)
				.map(p -> new AcademicPeriod(p.year(), p.term()))
				.toList());
		if (latest.isEmpty()) {
			return;
		}
		AcademicPeriod period = latest.get();
		List<StudentGrade> grades = SduDataMapper.grades(studentId, sduApiClient.getGrades(token, period.year(), period.term()));
		List<StudentAttendance> attendance = SduDataMapper.attendance(studentId,
				sduApiClient.getAttendance(token, period.year(), period.term()));
		transactionTemplate.executeWithoutResult(tx -> {
			studentGradeRepository.deleteByStudentIdAndPeriod(studentId, period.year(), period.term());
			studentGradeRepository.saveAll(grades);
			studentAttendanceRepository.deleteByStudentIdAndPeriod(studentId, period.year(), period.term());
			studentAttendanceRepository.saveAll(attendance);
		});
	}

	private void syncTranscript(UUID studentId, String token) {
		List<TranscriptRecord> transcript = SduDataMapper.transcript(studentId, sduApiClient.getTranscript(token));
		transactionTemplate.executeWithoutResult(tx -> {
			transcriptRecordRepository.deleteByStudentId(studentId);
			transcriptRecordRepository.saveAll(transcript);
		});
	}

	private void syncCurriculum(UUID studentId, String token) {
		List<CurriculumCourse> curriculum = SduDataMapper.curriculum(studentId, sduApiClient.getCurriculum(token));
		transactionTemplate.executeWithoutResult(tx -> {
			curriculumCourseRepository.deleteByStudentId(studentId);
			curriculumCourseRepository.saveAll(curriculum);
		});
	}

	private void syncSchedule(UUID studentId, String token) {
		List<ScheduleEntry> schedule = SduDataMapper.schedule(studentId, sduApiClient.getSchedule(token));
		transactionTemplate.executeWithoutResult(tx -> {
			scheduleEntryRepository.deleteByStudentId(studentId);
			scheduleEntryRepository.saveAll(schedule);
		});
	}

	/**
	 * 401 and SDU session loss stop the whole sync; anything else only skips the dataset.
	 */
	private void handleStepFailure(UUID studentId, String step, SduApiException e) {
		switch (e.getReason()) {
			case UNAUTHORIZED -> throw new FatalSyncException(SduConnectionStatus.EXPIRED,
					"SDU access expired or was revoked, sign in with SDU again");
			case RECONNECT_REQUIRED -> throw new FatalSyncException(SduConnectionStatus.RECONNECT_REQUIRED,
					"SDU needs you to sign in again (" + e.getCode() + ")");
			default -> log.warn("SDU sync step '{}' for student {} failed: {} ({})", step, studentId, e.getMessage(), e.getCode());
		}
	}

	private static String describe(SduApiException e) {
		return switch (e.getReason()) {
			case FORBIDDEN -> "permission not granted";
			case UPSTREAM -> "SDU is unavailable right now";
			default -> e.getCode();
		};
	}

	private void markConnection(UUID studentId, SduConnectionStatus newStatus, SyncStatus syncStatus, String error) {
		transactionTemplate.executeWithoutResult(tx -> sduConnectionRepository.findById(studentId).ifPresent(connection -> {
			if (newStatus != null) {
				connection.setStatus(newStatus);
			}
			connection.setLastSyncAt(Instant.now());
			connection.setLastSyncStatus(syncStatus);
			connection.setLastSyncError(error != null && error.length() > 1024 ? error.substring(0, 1024) : error);
			sduConnectionRepository.save(connection);
		}));
	}

	@FunctionalInterface
	private interface StepAction {
		void run(UUID studentId, String token);
	}

	private record Step(String name, StepAction action) {
		void run(UUID studentId, String token) {
			action.run(studentId, token);
		}
	}

	private static final class FatalSyncException extends RuntimeException {

		private final transient SduConnectionStatus status;

		private FatalSyncException(SduConnectionStatus status, String message) {
			super(message);
			this.status = status;
		}

	}

}
