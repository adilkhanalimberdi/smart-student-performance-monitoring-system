package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.service.StudentDataService;
import com.pm.course.backend.util.AcademicPeriod;
import com.pm.course.backend.util.RiskEvaluator;
import lombok.RequiredArgsConstructor;
import com.pm.course.backend.util.PageRequests;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StudentDataServiceImpl implements StudentDataService {

	private static final int DASHBOARD_ALERTS = 5;

	private final StudentProfileRepository studentProfileRepository;
	private final StudentGradeRepository studentGradeRepository;
	private final StudentAttendanceRepository studentAttendanceRepository;
	private final ScheduleEntryRepository scheduleEntryRepository;
	private final TranscriptRecordRepository transcriptRecordRepository;
	private final CurriculumCourseRepository curriculumCourseRepository;
	private final RiskScoreSnapshotRepository riskScoreSnapshotRepository;
	private final AcademicAlertRepository academicAlertRepository;
	private final RiskService riskService;
	private final SduSyncService sduSyncService;

	@Override
	public StudentDashboardResponse getDashboard(UUID studentId) {
		StudentProfile profile = studentProfileRepository.findByUserId(studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));

		List<StudentGrade> grades = studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		List<StudentAttendance> absences = studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		Optional<AcademicPeriod> current = RiskServiceImpl.currentPeriod(grades, absences);
		RiskEvaluator.Config config = riskService.loadConfig();

		List<CourseStatusResponse> courses = current
				.map(period -> currentCourses(period, grades, absences, config))
				.orElse(List.of());

		List<RiskPointResponse> riskHistory = riskScoreSnapshotRepository.findTop30ByUserIdOrderByComputedAtDesc(studentId).stream()
				.map(s -> new RiskPointResponse(s.getComputedAt(), s.getScore(), s.getLevel()))
				.sorted(Comparator.comparing(RiskPointResponse::computedAt))
				.toList();

		Instant fetchedAt = latest(Stream.concat(
				grades.stream().map(StudentGrade::getFetchedAt),
				absences.stream().map(StudentAttendance::getFetchedAt)));

		return new StudentDashboardResponse(
				toSummary(profile),
				getSduStatus(studentId),
				current.map(p -> new PeriodResponse(p.year(), p.term())).orElse(null),
				courses,
				riskHistory,
				getAlerts(studentId).stream().limit(DASHBOARD_ALERTS).toList(),
				fetchedAt,
				profile.getCurrentRiskScore() != null
						? riskDrivers(RiskServiceImpl.basis(grades, absences, profile.getCumulativeGpa()), config)
						: List.of(),
				riskLevels(config)
		);
	}

	/** Scores where the overall level becomes medium and high under the current formula, for the risk scale. */
	static RiskLevelsResponse riskLevels(RiskEvaluator.Config config) {
		return new RiskLevelsResponse(config.mediumThreshold(), config.highThreshold());
	}

	/**
	 * What the risk score is made of, largest part first, with the course behind each part (US15).
	 */
	static List<RiskDriverResponse> riskDrivers(RiskServiceImpl.RiskBasis basis, RiskEvaluator.Config config) {
		RiskEvaluator.Inputs in = basis.inputs();
		return RiskEvaluator.explain(in, config).stream()
				.map(c -> {
					RiskLevel level = RiskEvaluator.levelOfSubScore(c.subScore());
					return switch (c.metric()) {
						case RiskEvaluator.ABSENCE -> new RiskDriverResponse(c.metric(), level, c.points(),
								in.maxAbsencePercent(), basis.mostAbsences().getLesson(), basis.mostAbsences().getAbsencePercent(),
								config.absenceWarn(), config.absenceCrit());
						case RiskEvaluator.CURRENT_GRADE -> new RiskDriverResponse(c.metric(), level, c.points(),
								in.averageGrade(), basis.lowestGrade().getLesson(), basis.lowestGrade().getGrade(),
								config.gradeWarn(), config.gradeCrit());
						default -> new RiskDriverResponse(c.metric(), level, c.points(), in.gpa(), null, null,
								config.gpaWarn(), config.gpaCrit());
					};
				})
				.toList();
	}

	@Override
	public List<PeriodResponse> getPeriods(UUID studentId) {
		SortedSet<AcademicPeriod> periods = new TreeSet<>(Comparator.reverseOrder());
		studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId)
				.forEach(g -> periods.add(new AcademicPeriod(g.getYear(), g.getTerm())));
		studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId)
				.forEach(a -> periods.add(new AcademicPeriod(a.getYear(), a.getTerm())));
		return periods.stream().map(p -> new PeriodResponse(p.year(), p.term())).toList();
	}

	@Override
	public DatasetResponse<GradeResponse> getGrades(UUID studentId, Integer year, Integer term) {
		List<StudentGrade> grades = year != null && term != null
				? studentGradeRepository.findByStudentIdAndYearAndTermOrderByLessonAsc(studentId, year, term)
				: studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		return dataset(grades, StudentGrade::getFetchedAt, g -> new GradeResponse(
				g.getYear(), g.getTerm(), g.getLesson(), g.getGrade(), g.getLetterGrade(),
				g.getCredits(), g.getEcts(), g.getPfGrade(), g.getFinGrade()));
	}

	@Override
	public DatasetResponse<AbsenceResponse> getAbsences(UUID studentId, Integer year, Integer term) {
		List<StudentAttendance> absences = year != null && term != null
				? studentAttendanceRepository.findByStudentIdAndYearAndTermOrderByLessonAsc(studentId, year, term)
				: studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		return dataset(absences, StudentAttendance::getFetchedAt, a -> new AbsenceResponse(
				a.getYear(), a.getTerm(), a.getLesson(), a.getAbsencePercent()));
	}

	@Override
	public DatasetResponse<ScheduleEntryResponse> getSchedule(UUID studentId) {
		return dataset(scheduleEntryRepository.findByStudentIdOrderByCourseCodeAsc(studentId), ScheduleEntry::getFetchedAt,
				s -> new ScheduleEntryResponse(s.getCourseCode(), s.getCourseName(), s.getSection(), s.getLessonType(),
						s.getDayOfWeek(), s.getStartTime(), s.getEndTime(), s.getRoom(), s.getBuilding(), s.getTeacher(),
						s.getIsOnline()));
	}

	@Override
	public DatasetResponse<TranscriptRecordResponse> getTranscript(UUID studentId) {
		return dataset(transcriptRecordRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId),
				TranscriptRecord::getFetchedAt,
				t -> new TranscriptRecordResponse(t.getSemester(), t.getCourseCode(), t.getCourseName(), t.getCredits(),
						t.getEcts(), t.getGrade(), t.getGradePercent(), t.getLetterGrade(), t.getGradePoint(),
						t.getTraditionalGrade()));
	}

	@Override
	public DatasetResponse<CurriculumCourseResponse> getCurriculum(UUID studentId) {
		return dataset(curriculumCourseRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId),
				CurriculumCourse::getFetchedAt,
				c -> new CurriculumCourseResponse(c.getSemester(), c.getCourseCode(), c.getCourseName(), c.getCredits(),
						c.getEcts(), c.getPassed(), c.getCourseType(), c.getElectiveGroup(), c.getRequisites(), c.getStatus()));
	}

	@Override
	public AbsenceLimitResponse getAbsenceLimits(UUID studentId) {
		List<StudentGrade> grades = studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		List<StudentAttendance> absences = studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		RiskEvaluator.Config config = riskService.loadConfig();
		Optional<AcademicPeriod> current = RiskServiceImpl.currentPeriod(grades, absences);

		List<AbsenceLimitResponse.Course> courses = current
				.map(p -> absences.stream()
						.filter(a -> a.getYear() == p.year() && a.getTerm() == p.term())
						.filter(a -> a.getAbsencePercent() != null)
						.map(a -> toLimitCourse(a, config))
						.sorted(Comparator.comparing(AbsenceLimitResponse.Course::absencePercent).reversed()
								.thenComparing(AbsenceLimitResponse.Course::lesson))
						.toList())
				.orElse(List.of());

		return new AbsenceLimitResponse(config.absenceWarn(), config.absenceCrit(),
				current.map(p -> new PeriodResponse(p.year(), p.term())).orElse(null), courses,
				latest(absences.stream().map(StudentAttendance::getFetchedAt)));
	}

	@Override
	public CourseDetailResponse getCourseDetail(UUID studentId, String lesson, Integer year, Integer term) {
		List<StudentGrade> grades = studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		List<StudentAttendance> absences = studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		String wanted = key(lesson);
		boolean inPeriod = year != null && term != null;

		// Without an explicit period, the most recent term in which the course appears
		StudentGrade grade = grades.stream()
				.filter(g -> key(g.getLesson()).equals(wanted))
				.filter(g -> !inPeriod || (g.getYear() == year && g.getTerm() == term))
				.findFirst().orElse(null);
		StudentAttendance absence = absences.stream()
				.filter(a -> key(a.getLesson()).equals(wanted))
				.filter(a -> !inPeriod || (a.getYear() == year && a.getTerm() == term))
				.findFirst().orElse(null);
		if (grade == null && absence == null) {
			throw new ResourceNotFoundException("Course not found: " + lesson);
		}

		String name = grade != null ? grade.getLesson() : absence.getLesson();
		int courseYear = grade != null ? grade.getYear() : absence.getYear();
		int courseTerm = grade != null ? grade.getTerm() : absence.getTerm();
		RiskEvaluator.Config config = riskService.loadConfig();
		var gradeValue = grade != null ? grade.getGrade() : null;
		var absenceValue = absence != null ? absence.getAbsencePercent() : null;

		List<ScheduleEntryResponse> schedule = scheduleEntryRepository.findByStudentIdOrderByCourseCodeAsc(studentId).stream()
				.filter(s -> s.getCourseName() != null && key(s.getCourseName()).equals(wanted))
				.map(s -> new ScheduleEntryResponse(s.getCourseCode(), s.getCourseName(), s.getSection(), s.getLessonType(),
						s.getDayOfWeek(), s.getStartTime(), s.getEndTime(), s.getRoom(), s.getBuilding(), s.getTeacher(),
						s.getIsOnline()))
				.toList();

		// The timetable carries the course code, which links the course to its study-plan entry
		Set<String> codes = new HashSet<>();
		schedule.forEach(s -> {
			if (s.courseCode() != null) {
				codes.add(key(s.courseCode()));
			}
		});
		CurriculumCourseResponse studyPlan = curriculumCourseRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId).stream()
				.filter(c -> (c.getCourseName() != null && key(c.getCourseName()).equals(wanted))
						|| (c.getCourseCode() != null && codes.contains(key(c.getCourseCode()))))
				.findFirst()
				.map(c -> new CurriculumCourseResponse(c.getSemester(), c.getCourseCode(), c.getCourseName(), c.getCredits(),
						c.getEcts(), c.getPassed(), c.getCourseType(), c.getElectiveGroup(), c.getRequisites(), c.getStatus()))
				.orElse(null);

		GradeResponse gradeResponse = grade == null ? null : new GradeResponse(grade.getYear(), grade.getTerm(), grade.getLesson(),
				grade.getGrade(), grade.getLetterGrade(), grade.getCredits(), grade.getEcts(), grade.getPfGrade(), grade.getFinGrade());

		return new CourseDetailResponse(name, courseYear, courseTerm, gradeResponse, absenceValue,
				absenceValue == null ? null : absenceStatus(absenceValue, config), config.absenceCrit(),
				RiskEvaluator.courseLevel(absenceValue, gradeValue, config), schedule, studyPlan,
				latest(Stream.of(grade != null ? grade.getFetchedAt() : null, absence != null ? absence.getFetchedAt() : null)));
	}

	private static AbsenceLimitResponse.Course toLimitCourse(StudentAttendance a, RiskEvaluator.Config config) {
		BigDecimal percent = a.getAbsencePercent();
		BigDecimal crit = config.absenceCrit();
		BigDecimal hundred = new BigDecimal("100");
		BigDecimal remaining = crit.subtract(percent).max(BigDecimal.ZERO);
		BigDecimal used = crit.signum() <= 0 ? hundred
				: percent.multiply(hundred).divide(crit, 0, RoundingMode.HALF_UP).min(hundred);
		return new AbsenceLimitResponse.Course(a.getLesson(), percent, absenceStatus(percent, config), remaining, used);
	}

	private static String absenceStatus(BigDecimal percent, RiskEvaluator.Config config) {
		if (percent.compareTo(config.absenceCrit()) >= 0) {
			return "CRITICAL";
		}
		return percent.compareTo(config.absenceWarn()) >= 0 ? "WARNING" : "OK";
	}

	@Override
	public SduStatusResponse getSduStatus(UUID studentId) {
		return sduSyncService.getStatus(studentId);
	}

	@Override
	public List<AlertResponse> getAlerts(UUID userId) {
		return academicAlertRepository.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream()
				.map(StudentDataServiceImpl::toAlertResponse)
				.toList();
	}

	@Override
	public Page<AlertResponse> getAlertPage(UUID userId, Boolean isRead, int page, int size) {
		Pageable pageable = PageRequests.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"), "id");
		Page<AcademicAlert> alerts = isRead == null
				? academicAlertRepository.findByUserId(userId, pageable)
				: academicAlertRepository.findByUserIdAndIsRead(userId, isRead, pageable);
		return alerts.map(StudentDataServiceImpl::toAlertResponse);
	}

	private static AlertResponse toAlertResponse(AcademicAlert a) {
		return new AlertResponse(a.getId(), a.getRelatedStudentId(), a.getTitle(), a.getMessage(),
				a.getAlertType(), a.getSeverity(), a.isRead(), a.getCreatedAt());
	}

	static StudentSummaryResponse toSummary(StudentProfile profile) {
		User user = profile.getUser();
		User advisor = profile.getAdvisor();
		return StudentSummaryResponse.builder()
				.id(user.getId())
				.fullName(user.getFullName())
				.sduStudentId(user.getSduStudentId())
				.email(user.getEmail())
				.program(profile.getProgram())
				.advisorId(advisor != null ? advisor.getId() : null)
				.advisorName(advisor != null ? advisor.getFullName() : null)
				.sduAdvisorName(profile.getSduAdvisorName())
				.grantType(profile.getGrantType())
				.sduStatus(profile.getSduStatus())
				// GPA and credits come from the transcript; until it is synced there is no GPA to show
				.cumulativeGpa(profile.getTotalCredits() != null ? profile.getCumulativeGpa() : null)
				.totalCredits(profile.getTotalCredits())
				.totalEcts(profile.getTotalEcts())
				.riskScore(profile.getCurrentRiskScore())
				.riskLevel(profile.getRiskLevel())
				.riskComputedAt(profile.getRiskComputedAt())
				.build();
	}

	/**
	 * Joins grades and absences of one period by course name.
	 */
	private static List<CourseStatusResponse> currentCourses(AcademicPeriod period, List<StudentGrade> grades,
															 List<StudentAttendance> absences, RiskEvaluator.Config config) {
		Map<String, StudentGrade> gradeByLesson = new LinkedHashMap<>();
		grades.stream()
				.filter(g -> g.getYear() == period.year() && g.getTerm() == period.term())
				.forEach(g -> gradeByLesson.putIfAbsent(key(g.getLesson()), g));
		Map<String, StudentAttendance> absenceByLesson = new LinkedHashMap<>();
		absences.stream()
				.filter(a -> a.getYear() == period.year() && a.getTerm() == period.term())
				.forEach(a -> absenceByLesson.putIfAbsent(key(a.getLesson()), a));

		Set<String> lessons = new LinkedHashSet<>(gradeByLesson.keySet());
		lessons.addAll(absenceByLesson.keySet());

		return lessons.stream()
				.map(lesson -> {
					StudentGrade grade = gradeByLesson.get(lesson);
					StudentAttendance absence = absenceByLesson.get(lesson);
					String name = grade != null ? grade.getLesson() : absence.getLesson();
					var gradeValue = grade != null ? grade.getGrade() : null;
					var absenceValue = absence != null ? absence.getAbsencePercent() : null;
					return new CourseStatusResponse(name, gradeValue, grade != null ? grade.getLetterGrade() : null,
							grade != null ? grade.getCredits() : null, absenceValue,
							RiskEvaluator.courseLevel(absenceValue, gradeValue, config));
				})
				.sorted(Comparator.comparing(CourseStatusResponse::riskLevel).reversed()
						.thenComparing(CourseStatusResponse::lesson))
				.toList();
	}

	private static String key(String lesson) {
		return lesson.trim().toLowerCase(Locale.ROOT);
	}

	private static <E, R> DatasetResponse<R> dataset(List<E> rows, Function<E, Instant> fetchedAt, Function<E, R> mapper) {
		return new DatasetResponse<>(rows.stream().map(mapper).toList(), latest(rows.stream().map(fetchedAt)));
	}

	private static Instant latest(Stream<Instant> instants) {
		return instants.filter(Objects::nonNull).max(Comparator.naturalOrder()).orElse(null);
	}

}
