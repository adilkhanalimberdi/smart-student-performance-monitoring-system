package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.SduApiException;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.integration.sdu.dto.*;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.entity.SduSyncDataset;
import com.pm.course.backend.model.entity.SduSyncDatasetId;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.SduSyncService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.when;

/**
 * Exercises {@link SduSyncServiceImpl} against a real PostgreSQL schema (migrated by Flyway up to V7) with
 * a stubbed {@link SduApiClient}, so the dataset-state bookkeeping and the sync-in-progress guard are
 * verified against real transactions and constraints instead of mocked repositories.
 */
@SpringBootTest(properties = "spring.profiles.active=test")
@Testcontainers
class SduSyncIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	@MockitoBean
	private SduApiClient sduApiClient;

	@Autowired
	private SduSyncService sduSyncService;
	@Autowired
	private TokenCipher tokenCipher;
	@Autowired
	private UserRepository userRepository;
	@Autowired
	private StudentProfileRepository studentProfileRepository;
	@Autowired
	private SduConnectionRepository sduConnectionRepository;
	@Autowired
	private SduSyncDatasetRepository sduSyncDatasetRepository;
	@Autowired
	private TranscriptRecordRepository transcriptRecordRepository;

	private UUID studentId;

	@BeforeEach
	void setUp() {
		User user = userRepository.save(User.builder()
				.username("student-" + UUID.randomUUID())
				.fullName("Test Student")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build());
		studentId = user.getId();

		studentProfileRepository.save(StudentProfile.builder()
				.user(user)
				.cumulativeGpa(BigDecimal.ZERO)
				.currentRiskScore(BigDecimal.ZERO)
				.riskLevel(RiskLevel.LOW)
				.build());

		sduConnectionRepository.save(SduConnection.builder()
				.user(user)
				.accessTokenEnc(tokenCipher.encrypt("tok"))
				.status(SduConnectionStatus.CONNECTED)
				.expiresAt(Instant.now().plus(Duration.ofDays(10)))
				.connectedAt(Instant.now())
				.build());

		when(sduApiClient.getAcademicProfile("tok")).thenReturn(new SduAcademicProfile("CS", "Dr. Advisor", null, null, null));
		when(sduApiClient.getGradePeriods("tok")).thenReturn(new SduPeriodsResponse(List.of(new SduPeriod(2026, 1)), null));
		when(sduApiClient.getGrades(eq("tok"), any(), any())).thenReturn(new SduGradesResponse(
				List.of(new SduGrade("INF 202", 2026, 1, 80, "B", 5, 5, null, null)), null));
		when(sduApiClient.getAttendance(eq("tok"), any(), any())).thenReturn(new SduAttendanceResponse(
				List.of(new SduAttendance("INF 202", 2026, 1, 10)), null));
		when(sduApiClient.getSchedule("tok")).thenReturn(new SduScheduleResponse(List.of(), null));
		when(sduApiClient.getTranscript("tok")).thenReturn(new SduCoursesResponse(
				List.of(new SduCourse(1, "INF101", "Intro", 5, 5, true, "CORE", null, 30, 15, null, "PASSED",
						"A", 95, "A", 4.0, "Excellent")), null));
		when(sduApiClient.getCurriculum("tok")).thenReturn(new SduCoursesResponse(List.of(), null));
	}

	@Test
	void forcedFailureOfOneDataset_keepsOldRows_andNextRunRecovers() {
		SduSyncService.SyncResult first = sduSyncService.sync(studentId, SyncMode.FULL);
		assertThat(first.status()).isEqualTo(SyncStatus.SUCCESS);
		assertThat(transcriptRecordRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId)).hasSize(1);

		when(sduApiClient.getTranscript("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 500, "upstream_unavailable", "500"));

		SduSyncService.SyncResult second = sduSyncService.sync(studentId, SyncMode.FULL);
		assertThat(second.status()).isEqualTo(SyncStatus.PARTIAL);
		// The old transcript rows are kept, not wiped, despite the failed refresh
		assertThat(transcriptRecordRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId)).hasSize(1);

		SduSyncDataset transcriptState = sduSyncDatasetRepository
				.findById(new SduSyncDatasetId(studentId, SduSyncServiceImpl.TRANSCRIPT))
				.orElseThrow();
		assertThat(transcriptState.getErrorCode()).isEqualTo("sdu_unavailable");

		SduConnection afterFailure = sduConnectionRepository.findById(studentId).orElseThrow();
		assertThat(afterFailure.getLastSuccessAt()).isCloseTo(first.finishedAt(), within(1, ChronoUnit.MILLIS));

		doReturn(new SduCoursesResponse(
				List.of(new SduCourse(1, "INF101", "Intro", 5, 5, true, "CORE", null, 30, 15, null, "PASSED",
						"A", 95, "A", 4.0, "Excellent")), null)).when(sduApiClient).getTranscript("tok");

		SduSyncService.SyncResult third = sduSyncService.sync(studentId, SyncMode.RETRY_FAILED);
		assertThat(third.status()).isEqualTo(SyncStatus.SUCCESS);

		SduSyncDataset recovered = sduSyncDatasetRepository
				.findById(new SduSyncDatasetId(studentId, SduSyncServiceImpl.TRANSCRIPT))
				.orElseThrow();
		assertThat(recovered.getErrorCode()).isNull();
		assertThat(recovered.getLastSuccessAt()).isNotNull();

		SduConnection afterRecovery = sduConnectionRepository.findById(studentId).orElseThrow();
		assertThat(afterRecovery.getLastSuccessAt()).isCloseTo(third.finishedAt(), within(1, ChronoUnit.MILLIS));
	}

	@Test
	void twoConcurrentSyncs_exactlyOneRuns_theOtherReportsSyncInProgress() throws Exception {
		CountDownLatch started = new CountDownLatch(1);
		CountDownLatch release = new CountDownLatch(1);
		when(sduApiClient.getAcademicProfile("tok")).thenAnswer(invocation -> {
			started.countDown();
			if (!release.await(10, TimeUnit.SECONDS)) {
				throw new IllegalStateException("test did not release the first sync in time");
			}
			return new SduAcademicProfile("CS", "Dr. Advisor", null, null, null);
		});

		ExecutorService executor = Executors.newSingleThreadExecutor();
		try {
			Future<SduSyncService.SyncResult> firstRun = executor.submit(() -> sduSyncService.sync(studentId, SyncMode.FULL));
			assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();

			assertThatThrownBy(() -> sduSyncService.sync(studentId, SyncMode.FULL))
					.isInstanceOfSatisfying(SduConnectionException.class,
							e -> assertThat(e.getCode()).isEqualTo("sync_in_progress"));

			release.countDown();
			SduSyncService.SyncResult result = firstRun.get(10, TimeUnit.SECONDS);
			assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		} finally {
			executor.shutdown();
		}
	}

}
