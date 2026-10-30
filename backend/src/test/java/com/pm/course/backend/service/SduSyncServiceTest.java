package com.pm.course.backend.service;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.SduApiException;
import com.pm.course.backend.integration.sdu.SduTestFixtures;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.integration.sdu.dto.*;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.AdvisorProvisioner;
import com.pm.course.backend.service.impl.SduSyncServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.mockito.stubbing.Answer;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SduSyncServiceTest {

	@Mock
	private SduApiClient api;
	@Mock
	private PlatformTransactionManager transactionManager;
	@Mock
	private RiskService riskService;
	@Mock
	private AdvisorProvisioner advisorProvisioner;
	@Mock
	private SduConnectionRepository connectionRepository;
	@Mock
	private StudentProfileRepository studentProfileRepository;
	@Mock
	private StudentGradeRepository gradeRepository;
	@Mock
	private StudentAttendanceRepository attendanceRepository;
	@Mock
	private ScheduleEntryRepository scheduleRepository;
	@Mock
	private CurriculumCourseRepository curriculumRepository;
	@Mock
	private TranscriptRecordRepository transcriptRepository;
	@Mock
	private SduSyncDatasetRepository datasetRepository;

	private final TokenCipher tokenCipher = new TokenCipher(SduTestFixtures.properties());
	private final UUID studentId = UUID.randomUUID();
	private SduConnection connection;
	private SduSyncServiceImpl service;

	@BeforeEach
	void setUp() {
		service = newService(SduTestFixtures.properties());

		connection = SduConnection.builder()
				.userId(studentId)
				.accessTokenEnc(tokenCipher.encrypt("tok"))
				.status(SduConnectionStatus.CONNECTED)
				.expiresAt(Instant.now().plusSeconds(86400))
				.connectedAt(Instant.now())
				.build();
		when(connectionRepository.findById(studentId)).thenReturn(Optional.of(connection));
		when(datasetRepository.findByIdStudentId(studentId)).thenReturn(healthyDatasets());

		when(api.getAcademicProfile("tok")).thenReturn(new SduAcademicProfile("CS", "Dr. Advisor", null, null, null));
		when(api.getGradePeriods("tok")).thenReturn(new SduPeriodsResponse(
				List.of(new SduPeriod(2025, 2), new SduPeriod(2026, 1)), null));
		when(api.getGrades(eq("tok"), any(), any())).thenReturn(new SduGradesResponse(
				List.of(new SduGrade("INF 202", 2026, 1, 80, "B", 5, 5, null, null)), "2026-10-01T08:00:00Z"));
		when(api.getAttendance(eq("tok"), any(), any())).thenReturn(new SduAttendanceResponse(
				List.of(new SduAttendance("INF 202", 2026, 1, 10)), "2026-10-01T08:00:00Z"));
		when(api.getSchedule("tok")).thenReturn(new SduScheduleResponse(List.of(), null));
		when(api.getTranscript("tok")).thenReturn(new SduCoursesResponse(List.of(), null));
		when(api.getCurriculum("tok")).thenReturn(new SduCoursesResponse(List.of(), null));
	}

	private SduSyncServiceImpl newService(SduProperties properties) {
		return new SduSyncServiceImpl(api, tokenCipher, properties, new TransactionTemplate(transactionManager),
				riskService, advisorProvisioner, connectionRepository, studentProfileRepository, gradeRepository, attendanceRepository,
				scheduleRepository, curriculumRepository, transcriptRepository, datasetRepository);
	}

	/**
	 * Every dataset already succeeded in the past and nothing is currently failing - the baseline most
	 * tests want, so a QUICK or partial-FULL run still leaves risk gating satisfied.
	 */
	private List<SduSyncDataset> healthyDatasets() {
		Instant past = Instant.now().minusSeconds(3600);
		return List.of("profile", "grades", "attendance", "transcript", "curriculum", "schedule").stream()
				.map(name -> dataset(name, past, null, null))
				.toList();
	}

	private SduSyncDataset dataset(String name, Instant lastSuccessAt, String errorCode, String failedPeriods) {
		return SduSyncDataset.builder()
				.id(new SduSyncDatasetId(studentId, name))
				.lastAttemptAt(lastSuccessAt)
				.lastSuccessAt(errorCode == null ? lastSuccessAt : null)
				.errorCode(errorCode)
				.failedPeriods(failedPeriods)
				.consecutiveFailures(errorCode == null ? 0 : 1)
				.build();
	}

	@Test
	void quickSync_refreshesOnlyLatestPeriod() {
		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.QUICK);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api).getGrades("tok", 2026, 1);
		verify(api).getAttendance("tok", 2026, 1);
		verify(gradeRepository).deleteByStudentIdAndPeriod(studentId, 2026, 1);
		verify(gradeRepository, never()).deleteByStudentId(any());
		verify(api, never()).getTranscript(any());
		verify(riskService).recalculate(studentId);
		assertThat(connection.getLastSyncStatus()).isEqualTo(SyncStatus.SUCCESS);
		assertThat(connection.getLastSuccessAt()).isNotNull();
	}

	@SuppressWarnings("unchecked")
	@Test
	void fullSync_readsEveryPeriodSeparately_andReplacesEachOne() {
		when(api.getGrades("tok", 2025, 2)).thenReturn(new SduGradesResponse(
				List.of(new SduGrade("MAT 101", 2025, 2, 70, "C", 5, 5, null, null)), "2026-10-01T08:00:00Z"));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api, never()).getGrades("tok", null, null);
		verify(api).getGrades("tok", 2026, 1);
		verify(api).getGrades("tok", 2025, 2);
		verify(api).getAttendance("tok", 2026, 1);
		verify(api).getAttendance("tok", 2025, 2);
		verify(gradeRepository).deleteByStudentIdAndPeriod(studentId, 2026, 1);
		verify(gradeRepository).deleteByStudentIdAndPeriod(studentId, 2025, 2);
		verify(gradeRepository, never()).deleteByStudentId(any());
		ArgumentCaptor<List<StudentGrade>> saved = ArgumentCaptor.forClass(List.class);
		verify(gradeRepository, times(2)).saveAll(saved.capture());
		assertThat(saved.getAllValues().stream().flatMap(List::stream).toList())
				.extracting(StudentGrade::getLesson)
				.containsExactlyInAnyOrder("INF 202", "MAT 101");
		verify(api).getTranscript("tok");
		verify(api).getCurriculum("tok");
	}

	@Test
	void fullSync_slowPeriod_keepsItsOldData_andSavesTheOthers() {
		when(api.getGrades("tok", 2025, 2)).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 504, "upstream_timeout", "504"));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.PARTIAL);
		verify(gradeRepository).deleteByStudentIdAndPeriod(studentId, 2026, 1);
		verify(gradeRepository, never()).deleteByStudentIdAndPeriod(studentId, 2025, 2);
		assertThat(connection.getLastSyncFailed()).isEqualTo("grades");

		ArgumentCaptor<SduSyncDataset> saved = ArgumentCaptor.forClass(SduSyncDataset.class);
		verify(datasetRepository, atLeastOnce()).save(saved.capture());
		SduSyncDataset gradesRow = saved.getAllValues().stream()
				.filter(d -> d.getId().getDataset().equals("grades"))
				.reduce((a, b) -> b).orElseThrow();
		assertThat(gradesRow.getErrorCode()).isEqualTo("timeout");
		assertThat(gradesRow.getFailedPeriods()).isEqualTo("2025-2");
	}

	@Test
	void fullSync_dropsPeriodsSduNoLongerOffers() {
		StudentGrade stale = StudentGrade.builder().studentId(studentId).year(2020).term(1).lesson("Old").build();
		when(gradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId)).thenReturn(List.of(stale));

		service.sync(studentId, SyncMode.FULL);

		verify(gradeRepository).deleteByStudentIdAndPeriod(studentId, 2020, 1);
	}

	@Test
	void unauthorized_marksConnectionExpired_andStops() {
		when(api.getAcademicProfile("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UNAUTHORIZED, 401, "unauthorized", "401"));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.QUICK);

		assertThat(result.status()).isEqualTo(SyncStatus.FAILED);
		assertThat(connection.getStatus()).isEqualTo(SduConnectionStatus.EXPIRED);
		verify(riskService, never()).recalculate(any());
	}

	@Test
	void unauthorized_butTokenChangedMidRun_leavesTheNewConnectionUntouched() {
		when(api.getAcademicProfile("tok")).thenAnswer(invocation -> {
			// Simulates the student signing in again while this (now stale) run is still going
			connection.setAccessTokenEnc(tokenCipher.encrypt("new-tok"));
			throw new SduApiException(SduApiException.Reason.UNAUTHORIZED, 401, "unauthorized", "401");
		});

		service.sync(studentId, SyncMode.QUICK);

		assertThat(connection.getStatus()).isEqualTo(SduConnectionStatus.CONNECTED);
	}

	@Test
	void sduTwoFactorRequired_marksReconnectRequired() {
		when(api.getGradePeriods("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.RECONNECT_REQUIRED, 409, "sdu_2fa_required", "409"));

		service.sync(studentId, SyncMode.QUICK);

		assertThat(connection.getStatus()).isEqualTo(SduConnectionStatus.RECONNECT_REQUIRED);
	}

	@Test
	void gradePeriodsDown_usesAttendancePeriodsAndStillSyncsData() {
		when(api.getGradePeriods("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 502, "upstream_unavailable", "502"));
		when(api.getAttendancePeriods("tok")).thenReturn(new SduPeriodsResponse(
				List.of(new SduPeriod(2025, 2), new SduPeriod(2026, 1)), null));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.QUICK);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api).getGrades("tok", 2026, 1);
		verify(api).getAttendance("tok", 2026, 1);
		verify(gradeRepository).saveAll(anyList());
	}

	@Test
	void bothPeriodListsDown_usesSavedTerms() {
		when(api.getGradePeriods("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 502, "upstream_unavailable", "502"));
		when(api.getAttendancePeriods("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 502, "upstream_unavailable", "502"));
		when(gradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId)).thenReturn(List.of(
				StudentGrade.builder().studentId(studentId).year(2026).term(1).lesson("INF 202").build()));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api).getGrades("tok", 2026, 1);
		verify(api).getAttendance("tok", 2026, 1);
		// Saved terms are not proof of what SDU offers, so nothing is deleted
		verify(gradeRepository, never()).deleteByStudentIdAndPeriod(studentId, 2025, 2);
	}

	@SuppressWarnings("unchecked")
	@Test
	void termRowsLabelledDifferentlyOrNotAtAll_areKeptUnderTheTermAskedFor() {
		when(api.getGrades("tok", 2026, 1)).thenReturn(new SduGradesResponse(
				List.of(new SduGrade("INF 202", 2027, 1, 80, "B", 5, 5, null, null)), null));
		when(api.getAttendance("tok", 2026, 1)).thenReturn(new SduAttendanceResponse(
				List.of(new SduAttendance("INF 202", null, null, 10)), null));

		service.sync(studentId, SyncMode.QUICK);

		ArgumentCaptor<List<StudentGrade>> grades = ArgumentCaptor.forClass(List.class);
		verify(gradeRepository).saveAll(grades.capture());
		assertThat(grades.getValue()).singleElement()
				.satisfies(g -> assertThat(new int[]{g.getYear(), g.getTerm()}).containsExactly(2026, 1));
		ArgumentCaptor<List<StudentAttendance>> absences = ArgumentCaptor.forClass(List.class);
		verify(attendanceRepository).saveAll(absences.capture());
		assertThat(absences.getValue()).singleElement()
				.satisfies(a -> assertThat(new int[]{a.getYear(), a.getTerm()}).containsExactly(2026, 1));
	}

	@Test
	void termAnswerWithRowsOfSeveralOtherTerms_keepsSavedData() {
		when(api.getGrades("tok", 2026, 1)).thenReturn(new SduGradesResponse(List.of(
				new SduGrade("INF 202", 2024, 1, 80, "B", 5, 5, null, null),
				new SduGrade("MAT 101", 2024, 2, 70, "C", 5, 5, null, null)), null));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.QUICK);

		assertThat(result.status()).isEqualTo(SyncStatus.PARTIAL);
		verify(gradeRepository, never()).deleteByStudentIdAndPeriod(studentId, 2026, 1);
	}

	@Test
	void fullSync_everyTermEmpty_readsAllTermsAtOnce() {
		when(api.getGrades("tok", 2026, 1)).thenReturn(new SduGradesResponse(List.of(), null));
		when(api.getGrades("tok", 2025, 2)).thenReturn(new SduGradesResponse(List.of(), null));
		when(api.getGrades("tok", null, null)).thenReturn(new SduGradesResponse(
				List.of(new SduGrade("INF 202", 2026, 1, 80, "B", 5, 5, null, null)), null));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api).getGrades("tok", null, null);
		verify(api, never()).getAttendance("tok", null, null);
	}

	@Test
	void gradesAndAbsences_areReadOneTermAtATime_alongsideTheOtherDatasets() {
		AtomicInteger termCalls = new AtomicInteger();
		AtomicBoolean termsOverlapped = new AtomicBoolean();
		CountDownLatch scheduleStarted = new CountDownLatch(1);
		AtomicBoolean ranInParallel = new AtomicBoolean();
		Function<Object, Answer<Object>> termCall = value -> invocation -> {
			if (termCalls.incrementAndGet() > 1) {
				termsOverlapped.set(true);
			}
			Thread.sleep(20);
			termCalls.decrementAndGet();
			return value;
		};
		Function<Object, Answer<Object>> otherCall = value -> invocation -> {
			Thread.sleep(20);
			return value;
		};
		SduPeriodsResponse periods = new SduPeriodsResponse(List.of(new SduPeriod(2025, 2), new SduPeriod(2026, 1)), null);
		when(api.getGradePeriods("tok")).thenAnswer(invocation -> {
			// Only a parallel run can start the schedule while the term list is still being read
			ranInParallel.set(scheduleStarted.await(5, TimeUnit.SECONDS));
			return termCall.apply(periods).answer(invocation);
		});
		when(api.getAttendancePeriods("tok")).thenAnswer(termCall.apply(periods));
		when(api.getGrades(eq("tok"), any(), any())).thenAnswer(termCall.apply(new SduGradesResponse(
				List.of(new SduGrade("INF 202", 2026, 1, 80, "B", 5, 5, null, null)), null)));
		when(api.getAttendance(eq("tok"), any(), any())).thenAnswer(termCall.apply(new SduAttendanceResponse(
				List.of(new SduAttendance("INF 202", 2026, 1, 10)), null)));
		when(api.getAcademicProfile("tok")).thenAnswer(otherCall.apply(new SduAcademicProfile("CS", "Dr. Advisor", null, null, null)));
		when(api.getSchedule("tok")).thenAnswer(invocation -> {
			scheduleStarted.countDown();
			return otherCall.apply(new SduScheduleResponse(List.of(), null)).answer(invocation);
		});
		when(api.getTranscript("tok")).thenAnswer(otherCall.apply(new SduCoursesResponse(List.of(), null)));
		when(api.getCurriculum("tok")).thenAnswer(otherCall.apply(new SduCoursesResponse(List.of(), null)));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		assertThat(termsOverlapped).isFalse();
		assertThat(ranInParallel).isTrue();
		verify(api, times(2)).getGrades(eq("tok"), any(), any());
	}

	@Test
	void failedDataset_keepsOldData_andOthersStillSync() {
		when(api.getSchedule("tok")).thenThrow(
				new SduApiException(SduApiException.Reason.UPSTREAM, 504, "upstream_timeout", "504"));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.QUICK);

		assertThat(result.status()).isEqualTo(SyncStatus.PARTIAL);
		assertThat(result.warnings()).hasSize(1);
		verify(scheduleRepository, never()).deleteByStudentId(any());
		verify(gradeRepository).saveAll(anyList());
		assertThat(connection.getStatus()).isEqualTo(SduConnectionStatus.CONNECTED);
		verify(riskService).recalculate(studentId);
		assertThat(connection.getLastSyncFailed()).isEqualTo("schedule");
	}

	@Test
	void emptyTranscriptResponse_whenRowsExist_keepsOldRows() {
		when(transcriptRepository.existsByStudentId(studentId)).thenReturn(true);
		when(api.getTranscript("tok")).thenReturn(new SduCoursesResponse(List.of(), null));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.PARTIAL);
		verify(transcriptRepository, never()).deleteByStudentId(any());
		verify(transcriptRepository, never()).saveAll(any());
		assertThat(connection.getLastSyncFailed()).isEqualTo("transcript");
	}

	@Test
	void retryFailed_onlyRefetchesTheFailedDatasetAndItsFailedPeriods() {
		when(datasetRepository.findByIdStudentId(studentId)).thenReturn(List.of(
				dataset("profile", Instant.now(), null, null),
				dataset("grades", null, "timeout", "2025-2"),
				dataset("attendance", Instant.now(), null, null),
				dataset("transcript", Instant.now(), null, null),
				dataset("curriculum", Instant.now(), null, null),
				dataset("schedule", Instant.now(), null, null)));

		SduSyncService.SyncResult result = service.sync(studentId, SyncMode.RETRY_FAILED);

		verify(api).getGradePeriods("tok");
		verify(api).getGrades("tok", 2025, 2);
		verify(api, never()).getGrades("tok", 2026, 1);
		verify(api, never()).getAttendance(any(), any(), any());
		verify(api, never()).getAcademicProfile(any());
		verify(api, never()).getSchedule(any());
		verify(api, never()).getTranscript(any());
		verify(api, never()).getCurriculum(any());
		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
	}

	@Test
	void runDeadlineAlreadyExceeded_failsEveryDataset_withoutCallingSdu() {
		SduProperties expired = new SduProperties(SduTestFixtures.BASE_URL, SduTestFixtures.CLIENT_ID,
				SduTestFixtures.REDIRECT_URI, null, SduTestFixtures.FRONTEND_URL, SduTestFixtures.KEY,
				Duration.ofMinutes(10), Duration.ofSeconds(60), false, null, null, Duration.ofMinutes(2), 4,
				Duration.ofSeconds(-1));
		SduSyncServiceImpl deadlineService = newService(expired);

		SduSyncService.SyncResult result = deadlineService.sync(studentId, SyncMode.FULL);

		assertThat(result.status()).isEqualTo(SyncStatus.FAILED);
		verifyNoInteractions(api);
		verify(riskService, never()).recalculate(any());

		ArgumentCaptor<SduSyncDataset> saved = ArgumentCaptor.forClass(SduSyncDataset.class);
		verify(datasetRepository, atLeastOnce()).save(saved.capture());
		assertThat(saved.getAllValues()).extracting(SduSyncDataset::getErrorCode).contains("deadline_exceeded");
	}

	@Test
	void riskIsNotRecalculated_whenAnInputIsFailing_andRecalculatedAfterItRecovers() {
		when(datasetRepository.findByIdStudentId(studentId)).thenReturn(List.of(
				dataset("profile", Instant.now(), null, null),
				dataset("grades", Instant.now(), null, null),
				dataset("attendance", Instant.now(), null, null),
				dataset("transcript", null, "sdu_unavailable", null),
				dataset("curriculum", Instant.now(), null, null),
				dataset("schedule", Instant.now(), null, null)));

		service.sync(studentId, SyncMode.QUICK);
		verify(riskService, never()).recalculate(any());

		when(datasetRepository.findByIdStudentId(studentId)).thenReturn(healthyDatasets());
		service.sync(studentId, SyncMode.FULL);
		verify(riskService).recalculate(studentId);
	}

	@Test
	void profileSync_assignsMatchingAdvisor_onlyWhenNoneIsSet() {
		User advisor = User.builder().id(UUID.randomUUID()).fullName("Dr. Advisor").build();
		StudentProfile unassigned = StudentProfile.builder().userId(studentId).build();
		when(studentProfileRepository.findById(studentId)).thenReturn(Optional.of(unassigned));
		when(advisorProvisioner.findOrCreate("Dr. Advisor")).thenReturn(Optional.of(advisor));

		service.sync(studentId, SyncMode.QUICK);

		assertThat(unassigned.getProgram()).isEqualTo("CS");
		assertThat(unassigned.getAdvisor()).isEqualTo(advisor);

		User chosenByAdmin = User.builder().id(UUID.randomUUID()).fullName("Someone Else").build();
		StudentProfile assigned = StudentProfile.builder().userId(studentId).advisor(chosenByAdmin).build();
		when(studentProfileRepository.findById(studentId)).thenReturn(Optional.of(assigned));

		service.sync(studentId, SyncMode.QUICK);

		assertThat(assigned.getAdvisor()).isEqualTo(chosenByAdmin);
	}

	@Test
	void expiredToken_isNotUsed() {
		connection.setExpiresAt(Instant.now().minusSeconds(1));

		assertThatThrownBy(() -> service.sync(studentId, SyncMode.QUICK))
				.isInstanceOf(SduConnectionException.class);
		verifyNoInteractions(api);
	}

	@Test
	void manualSync_rightAfterAnotherSync_quietlyReturnsCurrentState() {
		Instant lastSync = Instant.now().minusSeconds(5);
		connection.setLastSyncAt(lastSync);
		connection.setLastSyncStatus(SyncStatus.PARTIAL);

		SduSyncService.SyncResult result = service.syncOnDemand(studentId);

		assertThat(result.status()).isEqualTo(SyncStatus.PARTIAL);
		assertThat(result.finishedAt()).isEqualTo(lastSync);
		verifyNoInteractions(api);
	}

	@Test
	void manualSync_afterIncompleteSync_retriesWithFullSync() {
		connection.setLastSyncAt(Instant.now().minusSeconds(60));
		connection.setLastSyncStatus(SyncStatus.PARTIAL);

		service.syncOnDemand(studentId);

		verify(api).getTranscript("tok");
		verify(api).getGrades("tok", 2025, 2);
	}

	@Test
	void manualSync_whenStale_refreshesFromSdu() {
		connection.setLastSyncAt(Instant.now().minusSeconds(3600));

		SduSyncService.SyncResult result = service.syncOnDemand(studentId);

		assertThat(result.status()).isEqualTo(SyncStatus.SUCCESS);
		verify(api).getGradePeriods("tok");
	}

	@Test
	void manualSync_whenADatasetIsFailing_retriesOnlyThatDataset() {
		connection.setLastSyncAt(Instant.now().minusSeconds(600));
		connection.setLastSyncStatus(SyncStatus.PARTIAL);
		connection.setLastSuccessAt(Instant.now().minusSeconds(600));
		when(datasetRepository.findByIdStudentId(studentId)).thenReturn(List.of(
				dataset("profile", Instant.now(), null, null),
				dataset("grades", Instant.now(), null, null),
				dataset("attendance", Instant.now(), null, null),
				dataset("transcript", null, "sdu_unavailable", null),
				dataset("curriculum", Instant.now(), null, null),
				dataset("schedule", Instant.now(), null, null)));

		service.syncOnDemand(studentId);

		verify(api).getTranscript("tok");
		verify(api, never()).getAcademicProfile(any());
		verify(api, never()).getSchedule(any());
	}

}
