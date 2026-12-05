package com.pm.course.backend.service.impl;

import com.pm.course.backend.config.SduProperties;
import com.pm.course.backend.dto.response.SduStatusResponse;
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

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SduSyncServiceImpl implements SduSyncService {

	static final String PROFILE = "profile";
	static final String GRADES = "grades";
	static final String ATTENDANCE = "attendance";
	static final String TRANSCRIPT = "transcript";
	static final String CURRICULUM = "curriculum";
	static final String SCHEDULE = "schedule";

	private static final List<String> ALL_DATASETS = List.of(PROFILE, GRADES, ATTENDANCE, TRANSCRIPT, CURRICULUM, SCHEDULE);
	private static final List<String> RISK_INPUTS = List.of(GRADES, ATTENDANCE, TRANSCRIPT);

	private static final Duration RETRY_AFTER_INCOMPLETE_SYNC = Duration.ofSeconds(20);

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
	private final SduSyncDatasetRepository sduSyncDatasetRepository;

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
		// report the current state instead of failing. After an incomplete sync a retry is allowed sooner.
		Instant now = Instant.now();
		Instant lastSync = connection.getLastSyncAt();
		Duration cooldown = connection.getLastSyncStatus() == SyncStatus.SUCCESS
				? sduProperties.manualSyncCooldown()
				: RETRY_AFTER_INCOMPLETE_SYNC;
		if (lastSync != null && lastSync.plus(cooldown).isAfter(now)) {
			return currentState(connection);
		}
		if (inProgress.contains(studentId)) {
			return currentState(connection);
		}
		try {
			boolean anyDatasetFailed = sduSyncDatasetRepository.findByIdStudentId(studentId).stream()
					.anyMatch(d -> d.getErrorCode() != null);
			return sync(studentId, SyncMode.next(connection.getLastSuccessAt(), anyDatasetFailed, now));
		} catch (SduConnectionException e) {
			if ("sync_in_progress".equals(e.getCode())) {
				return currentState(connection);
			}
			throw e;
		}
	}

	@Override
	public boolean isSyncing(UUID studentId) {
		return inProgress.contains(studentId);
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

	@Override
	public <T> T runWithoutSync(UUID studentId, Supplier<T> action) {
		if (!inProgress.add(studentId)) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sync_in_progress",
					"Your data is being synced or changed right now; try again in a minute");
		}
		try {
			return action.get();
		} finally {
			inProgress.remove(studentId);
		}
	}

	@Override
	public SduStatusResponse getStatus(UUID studentId) {
		Instant now = Instant.now();
		Map<String, SduSyncDataset> rows = sduSyncDatasetRepository.findByIdStudentId(studentId).stream()
				.collect(Collectors.toMap(d -> d.getId().getDataset(), Function.identity()));
		List<SduStatusResponse.DatasetSyncState> datasets = ALL_DATASETS.stream()
				.map(name -> {
					SduSyncDataset d = rows.get(name);
					return new SduStatusResponse.DatasetSyncState(name,
							d == null ? null : d.getLastSuccessAt(),
							d == null ? null : d.getLastAttemptAt(),
							d != null && d.getErrorCode() != null,
							d == null ? null : d.getErrorCode());
				})
				.toList();
		boolean riskUpToDate = riskReady(rows);
		List<String> failedDatasets = datasets.stream()
				.filter(SduStatusResponse.DatasetSyncState::failed)
				.map(SduStatusResponse.DatasetSyncState::name)
				.toList();

		return sduConnectionRepository.findById(studentId)
				.map(c -> {
					boolean expiresSoon = c.expiresSoon(now);
					return new SduStatusResponse(c.isUsable(now), c.getStatus(), c.getExpiresAt(), c.getLastSyncAt(),
							c.getLastSyncStatus(), c.getLastSyncError(), isSyncing(studentId), failedDatasets,
							c.getLastSuccessAt(), riskUpToDate, expiresSoon, datasets);
				})
				.orElse(new SduStatusResponse(false, null, null, null, null, null, false, List.of(), null, false, false, datasets));
	}

	/**
	 * Grades and absences (one term at a time) and the other datasets are read in parallel, within the run's
	 * request limit. SDU Platform reads all terms once and serves the term requests of the same sync from that read.
	 */
	private SyncResult doSync(UUID studentId, SyncMode mode) {
		SduConnection connection = sduConnectionRepository.findById(studentId)
				.orElseThrow(() -> new SduConnectionException(HttpStatus.CONFLICT, "sdu_not_connected", "SDU is not connected"));
		if (!connection.isUsable(Instant.now())) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sdu_reconnect_required",
					"The SDU connection has expired, sign in with SDU again");
		}
		String tokenSnapshot = connection.getAccessTokenEnc();

		Map<String, SduSyncDataset> existing = sduSyncDatasetRepository.findByIdStudentId(studentId).stream()
				.collect(Collectors.toMap(d -> d.getId().getDataset(), Function.identity()));
		Map<String, Boolean> attempted = ALL_DATASETS.stream()
				.collect(Collectors.toMap(Function.identity(), name -> attempt(mode, name, existing)));

		Run run = new Run(studentId, tokenCipher.decrypt(connection.getAccessTokenEnc()),
				new Semaphore(sduProperties.syncConcurrency(), true), Instant.now().plus(sduProperties.syncDeadline()));
		long started = System.nanoTime();

		log.info("SDU {} sync started for student {}", mode, studentId);
		List<Runnable> tasks = new ArrayList<>();
		if (attempted.get(GRADES) || attempted.get(ATTENDANCE)) {
			tasks.add(() -> {
				try {
					syncTerms(run, mode, attempted.get(GRADES), attempted.get(ATTENDANCE), existing);
				} catch (RuntimeException e) {
					// A task's exception would be lost in the executor; record it on both datasets instead
					failTerms(run, attempted.get(GRADES), attempted.get(ATTENDANCE), e);
				}
			});
		}
		if (attempted.get(PROFILE)) {
			tasks.add(() -> run.dataset(PROFILE, () -> syncAcademicProfile(run)));
		}
		if (attempted.get(SCHEDULE)) {
			tasks.add(() -> run.dataset(SCHEDULE, () -> syncSchedule(run)));
		}
		if (attempted.get(TRANSCRIPT)) {
			tasks.add(() -> run.dataset(TRANSCRIPT, () -> syncTranscript(run)));
		}
		if (attempted.get(CURRICULUM)) {
			tasks.add(() -> run.dataset(CURRICULUM, () -> syncCurriculum(run)));
		}
		parallel(tasks);

		FatalSyncException fatal = run.fatal.get();
		if (fatal != null) {
			markConnectionFatal(studentId, tokenSnapshot, fatal);
			log.warn("SDU sync for student {} aborted: {}", studentId, fatal.getMessage());
			return new SyncResult(SyncStatus.FAILED, List.of(fatal.getMessage()), Instant.now());
		}

		return finishRun(studentId, mode, run, existing, attempted, started);
	}

	/**
	 * Whether this dataset should be read from SDU this run. FULL always does; QUICK does everything except
	 * the transcript and curriculum; RETRY_FAILED only the datasets that are currently failing.
	 */
	private static boolean attempt(SyncMode mode, String name, Map<String, SduSyncDataset> existing) {
		return switch (mode) {
			case FULL -> true;
			case QUICK -> !TRANSCRIPT.equals(name) && !CURRICULUM.equals(name);
			case RETRY_FAILED -> {
				SduSyncDataset d = existing.get(name);
				yield d != null && d.getErrorCode() != null;
			}
		};
	}

	private void markConnectionFatal(UUID studentId, String tokenSnapshot, FatalSyncException fatal) {
		transactionTemplate.executeWithoutResult(tx -> sduConnectionRepository.findById(studentId).ifPresent(current -> {
			if (!Objects.equals(current.getAccessTokenEnc(), tokenSnapshot)) {
				// The student signed in again while this (now stale) run was still going; the fresh
				// connection must not be overwritten with a failure that belongs to the old token.
				log.info("SDU sync for student {} aborted but the token changed mid-run; leaving the new connection untouched",
						studentId);
				return;
			}
			current.setStatus(fatal.status);
			current.setLastSyncAt(Instant.now());
			current.setLastSyncStatus(SyncStatus.FAILED);
			current.setLastSyncError(fatal.getMessage());
			sduConnectionRepository.save(current);
		}));
	}

	/**
	 * Upserts the per-dataset state for everything attempted this run, updates the connection's overall
	 * status from the state of all six datasets (not only the attempted ones), and recalculates risk only
	 * when its inputs are complete.
	 */
	private SyncResult finishRun(UUID studentId, SyncMode mode, Run run, Map<String, SduSyncDataset> existing,
								Map<String, Boolean> attempted, long started) {
		Instant now = Instant.now();
		transactionTemplate.executeWithoutResult(tx -> {
			for (String name : ALL_DATASETS) {
				if (Boolean.TRUE.equals(attempted.get(name))) {
					upsertDatasetState(studentId, existing, name, run, now);
				}
			}
			sduConnectionRepository.findById(studentId).ifPresent(connection -> updateConnection(connection, existing, now));
		});

		List<String> failed = ALL_DATASETS.stream().filter(name -> isFailed(existing, name)).toList();
		SyncStatus status = failed.isEmpty() ? SyncStatus.SUCCESS
				: (failed.size() < ALL_DATASETS.size() ? SyncStatus.PARTIAL : SyncStatus.FAILED);
		List<String> warnings = failed.stream().map(name -> name + ": " + existing.get(name).getErrorMessage()).toList();

		if (riskReady(existing)) {
			riskService.recalculate(studentId);
		} else {
			log.info("risk not recalculated for {}: incomplete inputs {}", studentId,
					RISK_INPUTS.stream().filter(name -> !isSuccessful(existing, name)).toList());
		}

		log.info("SDU {} sync finished for student {} with status {} in {} ms", mode, studentId, status,
				Duration.ofNanos(System.nanoTime() - started).toMillis());
		return new SyncResult(status, warnings, now);
	}

	private void upsertDatasetState(UUID studentId, Map<String, SduSyncDataset> existing, String name, Run run, Instant now) {
		SduSyncDataset row = existing.get(name);
		if (row == null) {
			row = SduSyncDataset.builder().id(new SduSyncDatasetId(studentId, name)).consecutiveFailures(0).build();
		}
		row.setLastAttemptAt(now);
		String code = run.failureCodes.get(name);
		if (code == null) {
			row.setLastSuccessAt(now);
			row.setErrorCode(null);
			row.setErrorMessage(null);
			row.setFailedPeriods(null);
			row.setConsecutiveFailures(0);
		} else {
			row.setErrorCode(code);
			row.setErrorMessage(truncate(run.failureMessages.get(name), 1024));
			boolean periodDataset = GRADES.equals(name) || ATTENDANCE.equals(name);
			row.setFailedPeriods(periodDataset ? truncate(formatPeriods(run.failedPeriods.get(name)), 512) : null);
			row.setConsecutiveFailures(row.getConsecutiveFailures() + 1);
		}
		sduSyncDatasetRepository.save(row);
		existing.put(name, row);
	}

	private void updateConnection(SduConnection connection, Map<String, SduSyncDataset> existing, Instant now) {
		List<String> failed = ALL_DATASETS.stream().filter(name -> isFailed(existing, name)).toList();
		connection.setLastSyncAt(now);
		connection.setLastSyncStatus(failed.isEmpty() ? SyncStatus.SUCCESS
				: (failed.size() < ALL_DATASETS.size() ? SyncStatus.PARTIAL : SyncStatus.FAILED));
		connection.setLastSyncError(failed.isEmpty() ? null : truncate(failed.stream()
				.map(name -> name + ": " + existing.get(name).getErrorMessage())
				.collect(Collectors.joining("; ")), 1024));
		// V6 column, kept one release as the derived comma-separated summary of the dataset rows above
		connection.setLastSyncFailed(failed.isEmpty() ? null : String.join(",", failed));
		if (failed.isEmpty()) {
			connection.setLastSuccessAt(now);
		}
		sduConnectionRepository.save(connection);
	}

	private static boolean isFailed(Map<String, SduSyncDataset> states, String name) {
		SduSyncDataset d = states.get(name);
		return d != null && d.getErrorCode() != null;
	}

	private static boolean isSuccessful(Map<String, SduSyncDataset> states, String name) {
		SduSyncDataset d = states.get(name);
		return d != null && d.getLastSuccessAt() != null && d.getErrorCode() == null;
	}

	private static boolean riskReady(Map<String, SduSyncDataset> states) {
		return RISK_INPUTS.stream().allMatch(name -> isSuccessful(states, name));
	}

	private void syncAcademicProfile(Run run) {
		SduAcademicProfile academic = run.call(sduApiClient::getAcademicProfile);
		transactionTemplate.executeWithoutResult(tx -> studentProfileRepository.findById(run.studentId).ifPresent(profile -> {
			SduDataMapper.applyAcademicProfile(profile, academic);
			// An admin's choice is never overridden; students without an advisor get the one SDU names (created if new)
			if (profile.getAdvisor() == null) {
				advisorProvisioner.findOrCreate(profile.getSduAdvisorName()).ifPresent(profile::setAdvisor);
			}
			studentProfileRepository.save(profile);
		}));
	}

	/**
	 * Grades and absences of every period SDU offers (FULL), of the latest one only (QUICK), or only the
	 * periods that failed last time (RETRY_FAILED), newest first. Each period is replaced on its own, so one
	 * slow period never costs the others.
	 */
	private void syncTerms(Run run, SyncMode mode, boolean attemptGrades, boolean attemptAttendance,
							Map<String, SduSyncDataset> existing) {
		// SDU lists the terms it has grades for separately from the terms it has absences for. Either list can
		// fail on its own (the term lists have answered 502 while the data calls were fine), so each one falls
		// back to the other list and then to the terms already saved, and only then does the dataset fail.
		List<AcademicPeriod> gradeList = List.of();
		List<AcademicPeriod> attendanceList = List.of();
		RuntimeException listError = null;
		try {
			gradeList = periodsOf(run.call(sduApiClient::getGradePeriods));
		} catch (RuntimeException e) {
			if (endsSync(e)) {
				failTerms(run, attemptGrades, attemptAttendance, e);
				return;
			}
			listError = e;
			log.warn("SDU grade periods for student {} unavailable: {}", run.studentId, e.getMessage());
		}
		try {
			attendanceList = periodsOf(run.call(sduApiClient::getAttendancePeriods));
		} catch (RuntimeException e) {
			if (endsSync(e)) {
				failTerms(run, attemptGrades, attemptAttendance, e);
				return;
			}
			listError = listError != null ? listError : e;
			log.warn("SDU attendance periods for student {} unavailable: {}", run.studentId, e.getMessage());
		}

		// A list read from SDU may be used to delete saved terms SDU no longer offers; a saved-terms fallback may not
		boolean gradesAuthoritative = !gradeList.isEmpty();
		boolean attendanceAuthoritative = !attendanceList.isEmpty() || !gradeList.isEmpty();
		List<AcademicPeriod> periods = gradeList;
		List<AcademicPeriod> attendancePeriods = attendanceList;
		if (periods.isEmpty()) {
			periods = !attendanceList.isEmpty() ? attendanceList : savedPeriods(run.studentId);
		}
		if (attendancePeriods.isEmpty()) {
			attendancePeriods = !gradeList.isEmpty() ? gradeList : savedPeriods(run.studentId);
		}
		if (periods.isEmpty()) {
			if (listError != null) {
				// No term list and nothing saved: ask SDU for every term at once, which needs no list
				log.warn("SDU sync of terms for student {} falls back to reading all terms at once", run.studentId);
				if (attemptGrades) {
					run.dataset(GRADES, () -> syncAllGrades(run));
				}
				if (attemptAttendance) {
					run.dataset(ATTENDANCE, () -> syncAllAttendance(run));
				}
			}
			return;
		}
		if (gradeList.isEmpty() || attendanceList.isEmpty()) {
			log.warn("SDU sync of terms for student {} continues with {} term list", run.studentId,
					gradeList.isEmpty() && attendanceList.isEmpty() ? "the saved" : "the other");
		}

		List<AcademicPeriod> wantedGrades = attemptGrades ? wantedPeriods(mode, GRADES, existing, periods) : List.of();
		List<AcademicPeriod> wantedAttendance = attemptAttendance
				? wantedPeriods(mode, ATTENDANCE, existing, attendancePeriods) : List.of();
		for (AcademicPeriod period : wantedGrades) {
			run.datasetPeriod(GRADES, period, () -> syncGrades(run, period));
		}
		for (AcademicPeriod period : wantedAttendance) {
			run.datasetPeriod(ATTENDANCE, period, () -> syncAttendance(run, period));
		}

		// Every term read one at a time came back empty: ask SDU for every term at once before showing nothing
		if (mode == SyncMode.FULL && run.fatal.get() == null) {
			boolean gradesEmpty = run.gradeRows.get() == 0 && !run.failureCodes.containsKey(GRADES);
			boolean attendanceEmpty = run.attendanceRows.get() == 0 && !run.failureCodes.containsKey(ATTENDANCE);
			if (gradesEmpty || attendanceEmpty) {
				log.warn("SDU terms read one at a time for student {} were empty ({} grades, {} absences), reading all terms at once",
						run.studentId, run.gradeRows.get(), run.attendanceRows.get());
				if (gradesEmpty) {
					run.dataset(GRADES, () -> syncAllGrades(run));
				}
				if (attendanceEmpty) {
					run.dataset(ATTENDANCE, () -> syncAllAttendance(run));
				}
				return;
			}
		}
		log.info("SDU sync of terms for student {} saved {} grades and {} absences over {} terms",
				run.studentId, run.gradeRows.get(), run.attendanceRows.get(), wantedGrades.size());

		if (mode == SyncMode.FULL && run.fatal.get() == null) {
			Set<AcademicPeriod> offered = Set.copyOf(periods);
			Set<AcademicPeriod> offeredAttendance = Set.copyOf(attendancePeriods);
			if (gradesAuthoritative && !run.failureCodes.containsKey(GRADES)) {
				transactionTemplate.executeWithoutResult(tx -> studentGradeRepository
						.findByStudentIdOrderByYearDescTermDescLessonAsc(run.studentId).stream()
						.map(g -> new AcademicPeriod(g.getYear(), g.getTerm()))
						.filter(p -> !offered.contains(p))
						.distinct()
						.forEach(p -> studentGradeRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term())));
			}
			if (attendanceAuthoritative && !run.failureCodes.containsKey(ATTENDANCE)) {
				transactionTemplate.executeWithoutResult(tx -> studentAttendanceRepository
						.findByStudentIdOrderByYearDescTermDescLessonAsc(run.studentId).stream()
						.map(a -> new AcademicPeriod(a.getYear(), a.getTerm()))
						.filter(p -> !offeredAttendance.contains(p))
						.distinct()
						.forEach(p -> studentAttendanceRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term())));
			}
		}
	}

	private static void failTerms(Run run, boolean attemptGrades, boolean attemptAttendance, RuntimeException e) {
		if (attemptGrades) {
			run.fail(GRADES, e);
		}
		if (attemptAttendance) {
			run.fail(ATTENDANCE, e);
		}
	}

	/**
	 * Failures that stop the whole sync rather than one dataset.
	 */
	private static boolean endsSync(RuntimeException e) {
		return e instanceof AbortedException || (e instanceof SduApiException api
				&& (api.getReason() == SduApiException.Reason.UNAUTHORIZED
				|| api.getReason() == SduApiException.Reason.RECONNECT_REQUIRED));
	}

	/**
	 * Terms the student already has saved grades or absences for, newest first.
	 */
	private List<AcademicPeriod> savedPeriods(UUID studentId) {
		return java.util.stream.Stream.concat(
						studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId).stream()
								.map(g -> new AcademicPeriod(g.getYear(), g.getTerm())),
						studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId).stream()
								.map(a -> new AcademicPeriod(a.getYear(), a.getTerm())))
				.distinct()
				.sorted(Comparator.reverseOrder())
				.toList();
	}

	private static List<AcademicPeriod> periodsOf(SduPeriodsResponse response) {
		if (response == null || response.periods() == null) {
			return List.of();
		}
		return response.periods().stream()
				.filter(Objects::nonNull)
				.filter(p -> p.year() != null && p.term() != null)
				.map(p -> new AcademicPeriod(p.year(), p.term()))
				.distinct()
				.sorted(Comparator.reverseOrder())
				.toList();
	}

	/**
	 * FULL wants every offered period, QUICK only the current one, and RETRY_FAILED only the periods this
	 * dataset's row remembers as failed - or every period, if the periods call itself failed last time.
	 */
	private static List<AcademicPeriod> wantedPeriods(SyncMode mode, String dataset, Map<String, SduSyncDataset> existing,
														List<AcademicPeriod> offered) {
		if (mode == SyncMode.QUICK) {
			return offered.subList(0, 1);
		}
		if (mode == SyncMode.FULL) {
			return offered;
		}
		String failedPeriods = Optional.ofNullable(existing.get(dataset)).map(SduSyncDataset::getFailedPeriods).orElse(null);
		if (failedPeriods == null || failedPeriods.isBlank()) {
			return offered;
		}
		Set<AcademicPeriod> wanted = parsePeriods(failedPeriods);
		return offered.stream().filter(wanted::contains).toList();
	}

	private static String formatPeriods(Set<AcademicPeriod> periods) {
		if (periods == null || periods.isEmpty()) {
			return null;
		}
		return periods.stream().sorted().map(p -> p.year() + "-" + p.term()).collect(Collectors.joining(","));
	}

	private static Set<AcademicPeriod> parsePeriods(String value) {
		Set<AcademicPeriod> periods = new HashSet<>();
		for (String token : value.split(",")) {
			String[] parts = token.trim().split("-");
			if (parts.length == 2) {
				try {
					periods.add(new AcademicPeriod(Integer.parseInt(parts[0]), Integer.parseInt(parts[1])));
				} catch (NumberFormatException ignored) {
					// A malformed token is simply skipped; the next FULL sync cleans up everything anyway
				}
			}
		}
		return periods;
	}

	private static String truncate(String value, int max) {
		return value != null && value.length() > max ? value.substring(0, max) : value;
	}

	private void syncGrades(Run run, AcademicPeriod period) {
		SduGradesResponse response = run.call(token -> sduApiClient.getGrades(token, period.year(), period.term()));
		List<StudentGrade> grades = inPeriod(run, GRADES, period,
				SduDataMapper.grades(run.studentId, response, period.year(), period.term()),
				g -> new AcademicPeriod(g.getYear(), g.getTerm()),
				g -> {
					g.setYear(period.year());
					g.setTerm(period.term());
				});
		transactionTemplate.executeWithoutResult(tx -> {
			studentGradeRepository.deleteByStudentIdAndPeriod(run.studentId, period.year(), period.term());
			studentGradeRepository.saveAll(grades);
		});
		run.gradeRows.addAndGet(grades.size());
	}

	/**
	 * The rows of a one-term answer that belong to that term. When none carry the term asked for but all carry one
	 * other term, SDU labels terms in its data differently from its term list: the rows are the term asked for and
	 * are kept. Rows of several other terms mean SDU ignored the term, so the term keeps its saved data.
	 */
	private static <T> List<T> inPeriod(Run run, String dataset, AcademicPeriod period, List<T> rows,
										Function<T, AcademicPeriod> periodOf, java.util.function.Consumer<T> relabel) {
		List<T> matching = rows.stream().filter(r -> periodOf.apply(r).equals(period)).toList();
		if (!matching.isEmpty() || rows.isEmpty()) {
			return matching;
		}
		Set<AcademicPeriod> labels = rows.stream().map(periodOf).collect(java.util.stream.Collectors.toSet());
		if (labels.size() == 1) {
			log.warn("SDU {} for student {} asked for {} came back labelled {}; keeping them under {}",
					dataset, run.studentId, period, labels.iterator().next(), period);
			rows.forEach(relabel);
			return rows;
		}
		throw new SduApiException(SduApiException.Reason.INVALID_REQUEST, 200, "unexpected_terms",
				"SDU " + dataset + " asked for " + period + " returned rows of " + labels);
	}

	private void syncAllGrades(Run run) {
		SduGradesResponse response = run.call(token -> sduApiClient.getGrades(token, null, null));
		List<StudentGrade> grades = SduDataMapper.grades(run.studentId, response);
		transactionTemplate.executeWithoutResult(tx -> {
			grades.stream().map(g -> new AcademicPeriod(g.getYear(), g.getTerm())).distinct()
					.forEach(p -> studentGradeRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term()));
			studentGradeRepository.saveAll(grades);
		});
	}

	private void syncAllAttendance(Run run) {
		SduAttendanceResponse response = run.call(token -> sduApiClient.getAttendance(token, null, null));
		List<StudentAttendance> attendance = SduDataMapper.attendance(run.studentId, response);
		transactionTemplate.executeWithoutResult(tx -> {
			attendance.stream().map(a -> new AcademicPeriod(a.getYear(), a.getTerm())).distinct()
					.forEach(p -> studentAttendanceRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term()));
			studentAttendanceRepository.saveAll(attendance);
		});
	}

	private void syncAttendance(Run run, AcademicPeriod period) {
		SduAttendanceResponse response = run.call(token -> sduApiClient.getAttendance(token, period.year(), period.term()));
		List<StudentAttendance> attendance = inPeriod(run, ATTENDANCE, period,
				SduDataMapper.attendance(run.studentId, response, period.year(), period.term()),
				a -> new AcademicPeriod(a.getYear(), a.getTerm()),
				a -> {
					a.setYear(period.year());
					a.setTerm(period.term());
				});
		transactionTemplate.executeWithoutResult(tx -> {
			studentAttendanceRepository.deleteByStudentIdAndPeriod(run.studentId, period.year(), period.term());
			studentAttendanceRepository.saveAll(attendance);
		});
		run.attendanceRows.addAndGet(attendance.size());
	}

	/**
	 * Transcript and curriculum may never legitimately go from "has rows" to "has none": SDU answering 200
	 * with an empty list almost always means a transient upstream hiccup, so the old rows are kept instead.
	 */
	private void syncTranscript(Run run) {
		List<TranscriptRecord> transcript = SduDataMapper.transcript(run.studentId, run.call(sduApiClient::getTranscript));
		if (transcript.isEmpty() && transcriptRecordRepository.existsByStudentId(run.studentId)) {
			throw new EmptyResponseException();
		}
		transactionTemplate.executeWithoutResult(tx -> {
			transcriptRecordRepository.deleteByStudentId(run.studentId);
			transcriptRecordRepository.saveAll(transcript);
		});
	}

	private void syncCurriculum(Run run) {
		List<CurriculumCourse> curriculum = SduDataMapper.curriculum(run.studentId, run.call(sduApiClient::getCurriculum));
		if (curriculum.isEmpty() && curriculumCourseRepository.existsByStudentId(run.studentId)) {
			throw new EmptyResponseException();
		}
		transactionTemplate.executeWithoutResult(tx -> {
			curriculumCourseRepository.deleteByStudentId(run.studentId);
			curriculumCourseRepository.saveAll(curriculum);
		});
	}

	private void syncSchedule(Run run) {
		List<ScheduleEntry> schedule = SduDataMapper.schedule(run.studentId, run.call(sduApiClient::getSchedule));
		transactionTemplate.executeWithoutResult(tx -> {
			scheduleEntryRepository.deleteByStudentId(run.studentId);
			scheduleEntryRepository.saveAll(schedule);
		});
	}

	/**
	 * Runs the tasks on virtual threads and waits for all of them.
	 */
	private static void parallel(List<Runnable> tasks) {
		try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
			tasks.forEach(executor::submit);
		}
	}

	private static String describe(SduApiException e) {
		return switch (e.getReason()) {
			case FORBIDDEN -> "permission not granted";
			case UPSTREAM -> "SDU is unavailable right now";
			default -> e.getCode();
		};
	}

	/**
	 * Maps a failure to one of the stable codes stored in {@code sdu_sync_datasets.error_code}.
	 */
	private static String errorCode(SduApiException e) {
		if (e.getReason() == SduApiException.Reason.FORBIDDEN) {
			return "forbidden";
		}
		if (e.getReason() == SduApiException.Reason.UPSTREAM) {
			return switch (e.getCode()) {
				case "rate_limited" -> "rate_limited";
				case "upstream_timeout", "network_error" -> "timeout";
				default -> "sdu_unavailable";
			};
		}
		return "internal";
	}

	/**
	 * State shared by the parallel parts of one sync: the token, the request limit, the deadline and what
	 * went wrong, per dataset and - for grades/attendance - per period.
	 */
	private static final class Run {

		private final UUID studentId;
		private final String token;
		private final Semaphore permits;
		private final Instant deadline;
		private final AtomicReference<FatalSyncException> fatal = new AtomicReference<>();
		private final Map<String, String> failureCodes = new ConcurrentHashMap<>();
		private final Map<String, String> failureMessages = new ConcurrentHashMap<>();
		private final Map<String, Set<AcademicPeriod>> failedPeriods = new ConcurrentHashMap<>();
		private final AtomicInteger gradeRows = new AtomicInteger();
		private final AtomicInteger attendanceRows = new AtomicInteger();

		private Run(UUID studentId, String token, Semaphore permits, Instant deadline) {
			this.studentId = studentId;
			this.token = token;
			this.permits = permits;
			this.deadline = deadline;
		}

		/**
		 * One SDU request within the request limit; nothing new is sent once the sync is aborted or its
		 * deadline has passed.
		 */
		<T> T call(Function<String, T> request) {
			if (fatal.get() != null) {
				throw new AbortedException();
			}
			if (Instant.now().isAfter(deadline)) {
				throw new DeadlineExceededException();
			}
			permits.acquireUninterruptibly();
			try {
				if (fatal.get() != null) {
					throw new AbortedException();
				}
				if (Instant.now().isAfter(deadline)) {
					throw new DeadlineExceededException();
				}
				return request.apply(token);
			} finally {
				permits.release();
			}
		}

		void dataset(String name, Runnable action) {
			try {
				action.run();
			} catch (RuntimeException e) {
				fail(name, e);
			}
		}

		void datasetPeriod(String name, AcademicPeriod period, Runnable action) {
			try {
				action.run();
			} catch (RuntimeException e) {
				failPeriod(name, period, e);
			}
		}

		private void failPeriod(String name, AcademicPeriod period, RuntimeException e) {
			fail(name, e);
			if (!(e instanceof AbortedException)) {
				failedPeriods.computeIfAbsent(name, k -> ConcurrentHashMap.newKeySet()).add(period);
			}
		}

		/**
		 * 401 and SDU session loss stop the whole sync; anything else only skips the dataset and keeps its old data.
		 */
		void fail(String name, RuntimeException e) {
			if (e instanceof AbortedException) {
				return;
			}
			if (e instanceof DeadlineExceededException) {
				failureCodes.putIfAbsent(name, "deadline_exceeded");
				failureMessages.putIfAbsent(name, "sync deadline exceeded before this dataset could be refreshed");
				return;
			}
			if (e instanceof EmptyResponseException) {
				failureCodes.putIfAbsent(name, "empty_response");
				failureMessages.putIfAbsent(name, "SDU returned no rows while existing data is present");
				return;
			}
			if (!(e instanceof SduApiException sduError)) {
				log.error("SDU sync of {} for student {} failed", name, studentId, e);
				failureCodes.putIfAbsent(name, "internal");
				failureMessages.putIfAbsent(name, "internal error");
				return;
			}
			switch (sduError.getReason()) {
				case UNAUTHORIZED -> fatal.compareAndSet(null, new FatalSyncException(SduConnectionStatus.EXPIRED,
						"SDU access expired or was revoked, sign in with SDU again"));
				case RECONNECT_REQUIRED -> fatal.compareAndSet(null, new FatalSyncException(SduConnectionStatus.RECONNECT_REQUIRED,
						"SDU needs you to sign in again (" + sduError.getCode() + ")"));
				default -> {
					log.warn("SDU sync of {} for student {} failed: {} ({})", name, studentId, sduError.getMessage(), sduError.getCode());
					failureCodes.putIfAbsent(name, errorCode(sduError));
					failureMessages.putIfAbsent(name, describe(sduError));
				}
			}
		}

	}

	private static final class AbortedException extends RuntimeException {

		private AbortedException() {
			super(null, null, false, false);
		}

	}

	private static final class DeadlineExceededException extends RuntimeException {

		private DeadlineExceededException() {
			super(null, null, false, false);
		}

	}

	private static final class EmptyResponseException extends RuntimeException {

		private EmptyResponseException() {
			super(null, null, false, false);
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
