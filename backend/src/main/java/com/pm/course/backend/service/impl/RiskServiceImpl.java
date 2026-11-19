package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.service.event.RiskLevelChangedEvent;
import com.pm.course.backend.util.AcademicPeriod;
import com.pm.course.backend.util.RiskEvaluator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class RiskServiceImpl implements RiskService {

	private static final BigDecimal MAX_STORED_GPA = new BigDecimal("9.99");

	private final StudentProfileRepository studentProfileRepository;
	private final StudentGradeRepository studentGradeRepository;
	private final StudentAttendanceRepository studentAttendanceRepository;
	private final TranscriptRecordRepository transcriptRecordRepository;
	private final RiskThresholdRepository riskThresholdRepository;
	private final RiskScoreSnapshotRepository riskScoreSnapshotRepository;
	private final AcademicAlertRepository academicAlertRepository;
	private final ApplicationEventPublisher eventPublisher;

	@Override
	@Transactional(readOnly = true)
	public RiskEvaluator.Config loadConfig() {
		return RiskEvaluator.Config.from(riskThresholdRepository.findAll());
	}

	// Not a default interface method: a call through it would reach recalculate(id, true) on the target, past the
	// transactional proxy, and the row lock below needs a transaction.
	@Override
	@Transactional(rollbackFor = Exception.class)
	public StudentProfile recalculate(UUID studentId) {
		return recalculate(studentId, true);
	}

	@Override
	@Transactional(rollbackFor = Exception.class)
	public StudentProfile recalculate(UUID studentId, boolean raiseAlerts) {
		StudentProfile profile = studentProfileRepository.findForRiskUpdateByUserId(studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student profile not found: " + studentId));

		List<StudentGrade> grades = studentGradeRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		List<StudentAttendance> attendance = studentAttendanceRepository.findByStudentIdOrderByYearDescTermDescLessonAsc(studentId);
		List<TranscriptRecord> transcript = transcriptRecordRepository.findByStudentIdOrderBySemesterAscCourseCodeAsc(studentId);

		BigDecimal gpa = cumulativeGpa(transcript);

		RiskEvaluator.Config config = loadConfig();
		RiskEvaluator.Result result = RiskEvaluator.evaluate(basis(grades, attendance, gpa).inputs(), config);

		Instant now = Instant.now();
		RiskLevel previousLevel = profile.getRiskLevel();
		profile.setCurrentRiskScore(result.score());
		profile.setRiskLevel(result.level());
		profile.setRiskComputedAt(now);
		if (!transcript.isEmpty()) {
			profile.setCumulativeGpa(gpa != null ? gpa.min(MAX_STORED_GPA) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
			profile.setTotalCredits(sumEarned(transcript, TranscriptRecord::getCredits));
			profile.setTotalEcts(sumEarned(transcript, TranscriptRecord::getEcts));
		}
		StudentProfile saved = studentProfileRepository.save(profile);

		boolean changed = riskScoreSnapshotRepository.findFirstByUserIdOrderByComputedAtDesc(studentId)
				.map(last -> last.getScore().compareTo(result.score()) != 0 || last.getLevel() != result.level())
				.orElse(true);
		if (changed) {
			riskScoreSnapshotRepository.save(RiskScoreSnapshot.builder()
				.userId(studentId)
				.score(result.score())
				.level(result.level())
				.computedAt(now)
				.build());
		}

		if (raiseAlerts && previousLevel != null && result.level().compareTo(previousLevel) > 0) {
			raiseRiskAlerts(saved, previousLevel, result, now);
		}
		// US18: the advisor's AI insight follows level changes both ways; listeners run after this transaction commits
		if (raiseAlerts && previousLevel != null && result.level() != previousLevel) {
			eventPublisher.publishEvent(new RiskLevelChangedEvent(studentId, previousLevel, result.level(), result.score()));
		}
		if (raiseAlerts) {
			currentPeriod(grades, attendance).ifPresent(period -> raiseAbsenceAlerts(saved, period, attendance, config, now));
		}

		log.debug("Risk for student {} recalculated: score={}, level={}", studentId, result.score(), result.level());
		return saved;
	}

	/**
	 * The formula's inputs and the current-period courses behind them: the course with the most absences and the one
	 * with the lowest grade (the grade input itself is the average over the period's courses).
	 */
	public record RiskBasis(RiskEvaluator.Inputs inputs, StudentAttendance mostAbsences, StudentGrade lowestGrade) {}

	public static RiskBasis basis(List<StudentGrade> grades, List<StudentAttendance> attendance, BigDecimal gpa) {
		Optional<AcademicPeriod> current = currentPeriod(grades, attendance);
		List<StudentAttendance> periodAbsences = current.map(p -> attendance.stream()
						.filter(a -> a.getYear() == p.year() && a.getTerm() == p.term() && a.getAbsencePercent() != null)
						.toList())
				.orElse(List.of());
		List<StudentGrade> periodGrades = current.map(p -> grades.stream()
						.filter(g -> g.getYear() == p.year() && g.getTerm() == p.term() && g.getGrade() != null)
						.toList())
				.orElse(List.of());
		StudentAttendance mostAbsences = periodAbsences.stream()
				.max(java.util.Comparator.comparing(StudentAttendance::getAbsencePercent)).orElse(null);
		StudentGrade lowestGrade = periodGrades.stream()
				.min(java.util.Comparator.comparing(StudentGrade::getGrade)).orElse(null);
		RiskEvaluator.Inputs inputs = new RiskEvaluator.Inputs(
				mostAbsences != null ? mostAbsences.getAbsencePercent() : null,
				average(periodGrades.stream().map(StudentGrade::getGrade).toList()),
				gpa);
		return new RiskBasis(inputs, mostAbsences, lowestGrade);
	}

	static Optional<AcademicPeriod> currentPeriod(List<StudentGrade> grades, List<StudentAttendance> attendance) {
		List<AcademicPeriod> periods = new ArrayList<>();
		grades.forEach(g -> periods.add(new AcademicPeriod(g.getYear(), g.getTerm())));
		attendance.forEach(a -> periods.add(new AcademicPeriod(a.getYear(), a.getTerm())));
		return AcademicPeriod.latest(periods);
	}

	/**
	 * Credit-weighted mean grade point of the transcript courses that have one.
	 */
	static BigDecimal cumulativeGpa(List<TranscriptRecord> transcript) {
		BigDecimal points = BigDecimal.ZERO;
		BigDecimal credits = BigDecimal.ZERO;
		for (TranscriptRecord record : transcript) {
			if (record.getGradePoint() == null || record.getCredits() == null || record.getCredits().signum() <= 0) {
				continue;
			}
			points = points.add(record.getGradePoint().multiply(record.getCredits()));
			credits = credits.add(record.getCredits());
		}
		if (credits.signum() == 0) {
			return null;
		}
		return points.divide(credits, 2, RoundingMode.HALF_UP);
	}

	private static Integer sumEarned(List<TranscriptRecord> transcript, java.util.function.Function<TranscriptRecord, BigDecimal> field) {
		return transcript.stream()
				.filter(r -> r.getGradePoint() != null && r.getGradePoint().signum() > 0)
				.map(field)
				.filter(Objects::nonNull)
				.reduce(BigDecimal.ZERO, BigDecimal::add)
				.setScale(0, RoundingMode.HALF_UP)
				.intValue();
	}

	private static BigDecimal average(List<BigDecimal> values) {
		if (values.isEmpty()) {
			return null;
		}
		return values.stream()
				.reduce(BigDecimal.ZERO, BigDecimal::add)
				.divide(BigDecimal.valueOf(values.size()), 2, RoundingMode.HALF_UP);
	}

	/**
	 * Once per course, term and cutoff: tells the student (and their advisor) that a course's absences reached the
	 * warning or the critical cutoff (US12). A course already past the critical cutoff gets only the critical alert.
	 */
	private void raiseAbsenceAlerts(StudentProfile profile, AcademicPeriod period, List<StudentAttendance> attendance,
									RiskEvaluator.Config config, Instant now) {
		for (StudentAttendance a : attendance) {
			BigDecimal percent = a.getAbsencePercent();
			if (a.getYear() != period.year() || a.getTerm() != period.term() || percent == null
					|| percent.compareTo(config.absenceWarn()) < 0) {
				continue;
			}
			boolean critical = percent.compareTo(config.absenceCrit()) >= 0;
			String key = (critical ? "ABSENCE_CRIT:" : "ABSENCE_WARN:") + period.year() + "-" + period.term() + ":" + a.getLesson();
			String shown = percent.stripTrailingZeros().toPlainString() + "%";
			String limits = "the warning limit is " + config.absenceWarn().stripTrailingZeros().toPlainString()
					+ "% and the critical limit is " + config.absenceCrit().stripTrailingZeros().toPlainString() + "%";
			String severity = critical ? "CRITICAL" : "WARNING";
			saveOnce(AcademicAlert.builder()
					.userId(profile.getUserId())
					.relatedStudentId(profile.getUserId())
					.title("Absences in " + a.getLesson() + (critical ? " reached the critical limit" : " passed the warning limit"))
					.message("You have missed " + shown + " of " + a.getLesson() + " classes this term; " + limits + ". "
							+ (critical ? "Talk to your advisor and the instructor as soon as possible."
							: "Try not to miss more classes in this course."))
					.alertType("ABSENCE_LIMIT")
					.severity(severity)
					.createdAt(now)
					.dedupeKey(key)
					.build());
			if (profile.getAdvisor() != null) {
				saveOnce(AcademicAlert.builder()
						.userId(profile.getAdvisor().getId())
						.relatedStudentId(profile.getUserId())
						.title(profile.getUser().getFullName() + ": absences in " + a.getLesson() + " at " + shown)
						.message(profile.getUser().getFullName() + " has missed " + shown + " of " + a.getLesson()
								+ " classes this term; " + limits + ".")
						.alertType("ABSENCE_LIMIT")
						.severity(severity)
						.createdAt(now)
						.dedupeKey(key + ":" + profile.getUserId())
						.build());
			}
		}
	}

	private void saveOnce(AcademicAlert alert) {
		if (!academicAlertRepository.existsByUserIdAndDedupeKey(alert.getUserId(), alert.getDedupeKey())) {
			academicAlertRepository.save(alert);
		}
	}

	private void raiseRiskAlerts(StudentProfile profile, RiskLevel previousLevel, RiskEvaluator.Result result, Instant now) {
		String severity = result.level() == RiskLevel.HIGH ? "CRITICAL" : "WARNING";
		String studentName = profile.getUser().getFullName();

		String level = levelWord(result.level());
		String previous = levelWord(previousLevel);
		String score = scoreText(result.score());

		academicAlertRepository.save(AcademicAlert.builder()
				.userId(profile.getUserId())
				.relatedStudentId(profile.getUserId())
				.title("Your academic risk is now " + level)
				.message("Your risk score rose to " + score + " out of 100 (risk was " + previous + "). "
						+ "Check your absences and current grades, and talk to your advisor.")
				.alertType("RISK_LEVEL_UP")
				.severity(severity)
				.createdAt(now)
				.build());

		if (profile.getAdvisor() != null) {
			academicAlertRepository.save(AcademicAlert.builder()
					.userId(profile.getAdvisor().getId())
					.relatedStudentId(profile.getUserId())
					.title(studentName + " moved to " + level + " risk")
					.message(studentName + "'s risk score rose to " + score + " out of 100 (risk was " + previous + ").")
					.alertType("RISK_LEVEL_UP")
					.severity(severity)
					.createdAt(now)
					.build());
		}
	}

	// Alert texts are read by people: "high", not "HIGH"
	static String levelWord(RiskLevel level) {
		return level.name().toLowerCase(java.util.Locale.ROOT);
	}

	// Whole points, as everywhere in the UI: "73", not "73.40"
	static String scoreText(BigDecimal score) {
		return score.setScale(0, RoundingMode.HALF_UP).toPlainString();
	}

}
