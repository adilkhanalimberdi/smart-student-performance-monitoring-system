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

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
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
			return sync(studentId, SyncMode.next(lastSync, connection.getLastSyncStatus(), now));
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

	/**
	 * Datasets are read from SDU in parallel, and grades and absences one period at a time: asking SDU for every
	 * period in one request is slow and runs into its 90 second budget for students with many terms.
	 */
	private SyncResult doSync(UUID studentId, SyncMode mode) {
		SduConnection connection = sduConnectionRepository.findById(studentId)
				.orElseThrow(() -> new SduConnectionException(HttpStatus.CONFLICT, "sdu_not_connected", "SDU is not connected"));
		if (!connection.isUsable(Instant.now())) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sdu_reconnect_required",
					"The SDU connection has expired, sign in with SDU again");
		}

		Run run = new Run(studentId, tokenCipher.decrypt(connection.getAccessTokenEnc()),
				new Semaphore(sduProperties.syncConcurrency(), true));
		List<String> datasets = mode == SyncMode.FULL
				? List.of(PROFILE, GRADES, ATTENDANCE, TRANSCRIPT, CURRICULUM, SCHEDULE)
				: List.of(PROFILE, GRADES, ATTENDANCE, SCHEDULE);
		long started = System.nanoTime();

		log.info("SDU {} sync started for student {}", mode, studentId);
		List<Runnable> tasks = new ArrayList<>();
		// Terms first: the current term is what the dashboard shows
		tasks.add(() -> syncTerms(run, mode));
		tasks.add(() -> run.dataset(PROFILE, () -> syncAcademicProfile(run)));
		tasks.add(() -> run.dataset(SCHEDULE, () -> syncSchedule(run)));
		if (mode == SyncMode.FULL) {
			tasks.add(() -> run.dataset(TRANSCRIPT, () -> syncTranscript(run)));
			tasks.add(() -> run.dataset(CURRICULUM, () -> syncCurriculum(run)));
		}
		parallel(tasks);

		FatalSyncException fatal = run.fatal.get();
		if (fatal != null) {
			markConnection(studentId, fatal.status, SyncStatus.FAILED, fatal.getMessage(), datasets);
			log.warn("SDU sync for student {} aborted: {}", studentId, fatal.getMessage());
			return new SyncResult(SyncStatus.FAILED, List.of(fatal.getMessage()), Instant.now());
		}

		riskService.recalculate(studentId);

		List<String> failed = datasets.stream().filter(run.failures::containsKey).toList();
		List<String> warnings = failed.stream().map(name -> name + ": " + run.failures.get(name)).toList();
		SyncStatus status = failed.isEmpty() ? SyncStatus.SUCCESS
				: (failed.size() < datasets.size() ? SyncStatus.PARTIAL : SyncStatus.FAILED);
		markConnection(studentId, null, status, warnings.isEmpty() ? null : String.join("; ", warnings), failed);
		log.info("SDU {} sync finished for student {} with status {} in {} ms", mode, studentId, status,
				Duration.ofNanos(System.nanoTime() - started).toMillis());
		return new SyncResult(status, warnings, Instant.now());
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
	 * Grades and absences of every period SDU offers (FULL) or of the latest one only (QUICK), newest first.
	 * Each period is replaced on its own, so one slow period never costs the others.
	 */
	private void syncTerms(Run run, SyncMode mode) {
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
				run.fail(GRADES, e);
				run.fail(ATTENDANCE, e);
				return;
			}
			listError = e;
			log.warn("SDU grade periods for student {} unavailable: {}", run.studentId, e.getMessage());
		}
		try {
			attendanceList = periodsOf(run.call(sduApiClient::getAttendancePeriods));
		} catch (RuntimeException e) {
			if (endsSync(e)) {
				run.fail(GRADES, e);
				run.fail(ATTENDANCE, e);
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
				parallel(List.of(
						() -> run.dataset(GRADES, () -> syncAllGrades(run)),
						() -> run.dataset(ATTENDANCE, () -> syncAllAttendance(run))));
			}
			return;
		}
		if (gradeList.isEmpty() || attendanceList.isEmpty()) {
			log.warn("SDU sync of terms for student {} continues with {} term list", run.studentId,
					gradeList.isEmpty() && attendanceList.isEmpty() ? "the saved" : "the other");
		}

		List<AcademicPeriod> wantedGrades = mode == SyncMode.FULL ? periods : periods.subList(0, 1);
		List<AcademicPeriod> wantedAttendance = mode == SyncMode.FULL ? attendancePeriods : attendancePeriods.subList(0, 1);
		List<Runnable> tasks = new ArrayList<>();
		for (AcademicPeriod period : wantedGrades) {
			tasks.add(() -> run.dataset(GRADES, () -> syncGrades(run, period)));
		}
		for (AcademicPeriod period : wantedAttendance) {
			tasks.add(() -> run.dataset(ATTENDANCE, () -> syncAttendance(run, period)));
		}
		parallel(tasks);

		// Every term read one at a time came back empty: ask SDU for every term at once before showing nothing
		if (mode == SyncMode.FULL && run.fatal.get() == null) {
			List<Runnable> fallbacks = new ArrayList<>();
			if (run.gradeRows.get() == 0 && !run.failures.containsKey(GRADES)) {
				fallbacks.add(() -> run.dataset(GRADES, () -> syncAllGrades(run)));
			}
			if (run.attendanceRows.get() == 0 && !run.failures.containsKey(ATTENDANCE)) {
				fallbacks.add(() -> run.dataset(ATTENDANCE, () -> syncAllAttendance(run)));
			}
			if (!fallbacks.isEmpty()) {
				log.warn("SDU terms read one at a time for student {} were empty ({} grades, {} absences), reading all terms at once",
						run.studentId, run.gradeRows.get(), run.attendanceRows.get());
				parallel(fallbacks);
				return;
			}
		}
		log.info("SDU sync of terms for student {} saved {} grades and {} absences over {} terms",
				run.studentId, run.gradeRows.get(), run.attendanceRows.get(), wantedGrades.size());

		if (mode == SyncMode.FULL && run.fatal.get() == null) {
			Set<AcademicPeriod> offered = Set.copyOf(periods);
			Set<AcademicPeriod> offeredAttendance = Set.copyOf(attendancePeriods);
			if (gradesAuthoritative && !run.failures.containsKey(GRADES)) {
				transactionTemplate.executeWithoutResult(tx -> studentGradeRepository
						.findByStudentIdOrderByYearDescTermDescLessonAsc(run.studentId).stream()
						.map(g -> new AcademicPeriod(g.getYear(), g.getTerm()))
						.filter(p -> !offered.contains(p))
						.distinct()
						.forEach(p -> studentGradeRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term())));
			}
			if (attendanceAuthoritative && !run.failures.containsKey(ATTENDANCE)) {
				transactionTemplate.executeWithoutResult(tx -> studentAttendanceRepository
						.findByStudentIdOrderByYearDescTermDescLessonAsc(run.studentId).stream()
						.map(a -> new AcademicPeriod(a.getYear(), a.getTerm()))
						.filter(p -> !offeredAttendance.contains(p))
						.distinct()
						.forEach(p -> studentAttendanceRepository.deleteByStudentIdAndPeriod(run.studentId, p.year(), p.term())));
			}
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

	private void syncTranscript(Run run) {
		List<TranscriptRecord> transcript = SduDataMapper.transcript(run.studentId, run.call(sduApiClient::getTranscript));
		transactionTemplate.executeWithoutResult(tx -> {
			transcriptRecordRepository.deleteByStudentId(run.studentId);
			transcriptRecordRepository.saveAll(transcript);
		});
	}

	private void syncCurriculum(Run run) {
		List<CurriculumCourse> curriculum = SduDataMapper.curriculum(run.studentId, run.call(sduApiClient::getCurriculum));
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

	private void markConnection(UUID studentId, SduConnectionStatus newStatus, SyncStatus syncStatus, String error,
								List<String> failedDatasets) {
		transactionTemplate.executeWithoutResult(tx -> sduConnectionRepository.findById(studentId).ifPresent(connection -> {
			if (newStatus != null) {
				connection.setStatus(newStatus);
			}
			connection.setLastSyncAt(Instant.now());
			connection.setLastSyncStatus(syncStatus);
			connection.setLastSyncError(error != null && error.length() > 1024 ? error.substring(0, 1024) : error);
			connection.setLastSyncFailed(failedDatasets.isEmpty() ? null : String.join(",", failedDatasets));
			sduConnectionRepository.save(connection);
		}));
	}

	/**
	 * State shared by the parallel parts of one sync: the token, the request limit and what went wrong.
	 */
	private static final class Run {

		private final UUID studentId;
		private final String token;
		private final Semaphore permits;
		private final AtomicReference<FatalSyncException> fatal = new AtomicReference<>();
		private final Map<String, String> failures = new ConcurrentHashMap<>();
		private final AtomicInteger gradeRows = new AtomicInteger();
		private final AtomicInteger attendanceRows = new AtomicInteger();

		private Run(UUID studentId, String token, Semaphore permits) {
			this.studentId = studentId;
			this.token = token;
			this.permits = permits;
		}

		/**
		 * One SDU request within the request limit; nothing new is sent once the sync is aborted.
		 */
		<T> T call(Function<String, T> request) {
			if (fatal.get() != null) {
				throw new AbortedException();
			}
			permits.acquireUninterruptibly();
			try {
				if (fatal.get() != null) {
					throw new AbortedException();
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

		/**
		 * 401 and SDU session loss stop the whole sync; anything else only skips the dataset and keeps its old data.
		 */
		void fail(String name, RuntimeException e) {
			if (e instanceof AbortedException) {
				return;
			}
			if (!(e instanceof SduApiException sduError)) {
				log.error("SDU sync of {} for student {} failed", name, studentId, e);
				failures.putIfAbsent(name, "internal error");
				return;
			}
			switch (sduError.getReason()) {
				case UNAUTHORIZED -> fatal.compareAndSet(null, new FatalSyncException(SduConnectionStatus.EXPIRED,
						"SDU access expired or was revoked, sign in with SDU again"));
				case RECONNECT_REQUIRED -> fatal.compareAndSet(null, new FatalSyncException(SduConnectionStatus.RECONNECT_REQUIRED,
						"SDU needs you to sign in again (" + sduError.getCode() + ")"));
				default -> {
					log.warn("SDU sync of {} for student {} failed: {} ({})", name, studentId, sduError.getMessage(), sduError.getCode());
					failures.putIfAbsent(name, describe(sduError));
				}
			}
		}

	}

	private static final class AbortedException extends RuntimeException {

		private AbortedException() {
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
