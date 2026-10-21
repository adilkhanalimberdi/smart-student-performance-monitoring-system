package com.pm.course.backend.service.impl;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.repository.SduAuthAttemptRepository;
import com.pm.course.backend.repository.SduConnectionRepository;
import com.pm.course.backend.repository.SduLoginCodeRepository;
import com.pm.course.backend.service.SduSyncService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SduSyncSchedulerTest {

	@Mock
	private SduSyncService sduSyncService;
	@Mock
	private SduConnectionRepository sduConnectionRepository;
	@Mock
	private SduAuthAttemptRepository sduAuthAttemptRepository;
	@Mock
	private SduLoginCodeRepository sduLoginCodeRepository;
	@Mock
	private AcademicAlertRepository academicAlertRepository;

	private SduSyncScheduler scheduler;
	private ListAppender<ILoggingEvent> logs;
	private Logger schedulerLogger;

	@BeforeEach
	void setUp() {
		scheduler = new SduSyncScheduler(sduSyncService, sduConnectionRepository, sduAuthAttemptRepository,
				sduLoginCodeRepository, academicAlertRepository);

		when(sduConnectionRepository.findByStatusAndExpiresAtBetween(any(), any(), any())).thenReturn(List.of());

		schedulerLogger = (Logger) LoggerFactory.getLogger(SduSyncScheduler.class);
		logs = new ListAppender<>();
		logs.start();
		schedulerLogger.addAppender(logs);
	}

	@AfterEach
	void tearDown() {
		schedulerLogger.detachAppender(logs);
	}

	private static SduConnection connection(UUID userId, Instant expiresAt) {
		return SduConnection.builder()
				.userId(userId)
				.status(SduConnectionStatus.CONNECTED)
				.expiresAt(expiresAt)
				.connectedAt(Instant.now())
				.build();
	}

	private String logMessage(String containing) {
		return logs.list.stream()
				.map(ILoggingEvent::getFormattedMessage)
				.filter(m -> m.contains(containing))
				.findFirst()
				.orElseThrow(() -> new AssertionError("No log line contains \"" + containing + "\". Logged: "
						+ logs.list.stream().map(ILoggingEvent::getFormattedMessage).toList()));
	}

	@Test
	void studentThrowingRuntimeException_doesNotStopOthers_andCountsAsFailed() {
		UUID failing = UUID.randomUUID();
		UUID succeeding = UUID.randomUUID();
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(failing, Instant.now().plusSeconds(86400)),
						connection(succeeding, Instant.now().plusSeconds(86400))));
		when(sduSyncService.sync(failing, SyncMode.FULL)).thenThrow(new RuntimeException("boom"));
		when(sduSyncService.sync(succeeding, SyncMode.FULL))
				.thenReturn(new SduSyncService.SyncResult(SyncStatus.SUCCESS, List.of(), Instant.now()));

		scheduler.syncAllConnectedStudents();

		verify(sduSyncService).sync(failing, SyncMode.FULL);
		verify(sduSyncService).sync(succeeding, SyncMode.FULL);
		assertThat(logMessage("Nightly SDU sync finished")).contains("total=2").contains("success=1").contains("failed=1");
	}

	@Test
	void nullExpiresAt_connectionIsStillSynced() {
		UUID studentId = UUID.randomUUID();
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(studentId, null)));
		when(sduSyncService.sync(studentId, SyncMode.FULL))
				.thenReturn(new SduSyncService.SyncResult(SyncStatus.SUCCESS, List.of(), Instant.now()));

		scheduler.syncAllConnectedStudents();

		verify(sduSyncService).sync(studentId, SyncMode.FULL);
		assertThat(logMessage("Nightly SDU sync finished")).contains("success=1");
	}

	@Test
	void inProgressStudent_isCountedSkipped_notFailed_andLoggedAtInfo() {
		UUID studentId = UUID.randomUUID();
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(studentId, Instant.now().plusSeconds(86400))));
		when(sduSyncService.sync(studentId, SyncMode.FULL))
				.thenThrow(new SduConnectionException(HttpStatus.CONFLICT, "sync_in_progress", "A sync is already running"));

		scheduler.syncAllConnectedStudents();

		assertThat(logMessage("Nightly SDU sync finished")).contains("skipped=1").contains("failed=0");
		ILoggingEvent studentLine = logs.list.stream()
				.filter(e -> e.getFormattedMessage().contains("status=skipped"))
				.findFirst()
				.orElseThrow(() -> new AssertionError("No per-student skipped log line found"));
		assertThat(studentLine.getLevel()).isEqualTo(Level.INFO);
	}

	@Test
	void otherConnectionFailure_isLoggedAsErrorAtWarnLevel_andCountsAsFailed() {
		UUID studentId = UUID.randomUUID();
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(studentId, Instant.now().plusSeconds(86400))));
		when(sduSyncService.sync(studentId, SyncMode.FULL))
				.thenThrow(new SduConnectionException(HttpStatus.CONFLICT, "sdu_reconnect_required", "reconnect"));

		scheduler.syncAllConnectedStudents();

		assertThat(logMessage("Nightly SDU sync finished")).contains("failed=1").contains("skipped=0");
		ILoggingEvent studentLine = logs.list.stream()
				.filter(e -> e.getFormattedMessage().contains("status=error"))
				.findFirst()
				.orElseThrow(() -> new AssertionError("No per-student error log line found"));
		assertThat(studentLine.getLevel()).isEqualTo(Level.WARN);
	}

	@Test
	void expiryWarning_runsBeforeTheSyncLoop() {
		UUID expiring = UUID.randomUUID();
		UUID syncing = UUID.randomUUID();
		when(sduConnectionRepository.findByStatusAndExpiresAtBetween(eq(SduConnectionStatus.CONNECTED),
				argThat(from -> from.isAfter(Instant.now().minusSeconds(5))), any()))
				.thenReturn(List.of(connection(expiring, Instant.now().plusSeconds(3600))));
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(syncing, Instant.now().plusSeconds(86400))));
		when(sduSyncService.sync(syncing, SyncMode.FULL))
				.thenReturn(new SduSyncService.SyncResult(SyncStatus.SUCCESS, List.of(), Instant.now()));

		scheduler.syncAllConnectedStudents();

		InOrder order = inOrder(academicAlertRepository, sduConnectionRepository);
		order.verify(academicAlertRepository).existsByUserIdAndAlertTypeAndCreatedAtAfter(eq(expiring), anyString(), any());
		order.verify(sduConnectionRepository).findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any());
	}

	@Test
	void expiryWarning_notCreatedTwiceInTheSameWindow() {
		UUID studentId = UUID.randomUUID();
		when(sduConnectionRepository.findByStatusAndExpiresAtBetween(eq(SduConnectionStatus.CONNECTED),
				argThat(from -> from.isAfter(Instant.now().minusSeconds(5))), any()))
				.thenReturn(List.of(connection(studentId, Instant.now().plusSeconds(3600))));
		when(academicAlertRepository.existsByUserIdAndAlertTypeAndCreatedAtAfter(eq(studentId), anyString(), any()))
				.thenReturn(true);
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any())).thenReturn(List.of());

		scheduler.syncAllConnectedStudents();

		verify(academicAlertRepository, never()).save(any());
	}

	@Test
	void overlappingTrigger_isSkippedWhileAPreviousRunIsInProgress() {
		UUID studentId = UUID.randomUUID();
		when(sduConnectionRepository.findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any()))
				.thenReturn(List.of(connection(studentId, Instant.now().plusSeconds(86400))));
		when(sduSyncService.sync(studentId, SyncMode.FULL)).thenAnswer(invocation -> {
			// Simulates a second trigger firing while this run is still in progress.
			scheduler.syncAllConnectedStudents();
			return new SduSyncService.SyncResult(SyncStatus.SUCCESS, List.of(), Instant.now());
		});

		scheduler.syncAllConnectedStudents();

		verify(sduConnectionRepository, times(1)).findUsableByStatus(eq(SduConnectionStatus.CONNECTED), any());
		assertThat(logMessage("skipping")).contains("still in progress");
	}

}
