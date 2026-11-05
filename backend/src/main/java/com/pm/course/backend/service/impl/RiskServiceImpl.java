package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.RiskService;
import com.pm.course.backend.util.AcademicPeriod;
import com.pm.course.backend.util.RiskEvaluator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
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

		Optional<AcademicPeriod> current = currentPeriod(grades, attendance);

		BigDecimal maxAbsence = current.flatMap(period -> attendance.stream()
						.filter(a -> a.getYear() == period.year() && a.getTerm() == period.term())
						.map(StudentAttendance::getAbsencePercent)
						.filter(Objects::nonNull)
						.max(BigDecimal::compareTo))
				.orElse(null);

		BigDecimal averageGrade = current.map(period -> average(grades.stream()
						.filter(g -> g.getYear() == period.year() && g.getTerm() == period.term())
						.map(StudentGrade::getGrade)
						.filter(Objects::nonNull)
						.toList()))
				.orElse(null);

		BigDecimal gpa = cumulativeGpa(transcript);

		RiskEvaluator.Config config = loadConfig();
		RiskEvaluator.Result result = RiskEvaluator.evaluate(new RiskEvaluator.Inputs(maxAbsence, averageGrade, gpa), config);

		RiskLevel previousLevel = profile.getRiskLevel();
		profile.setCurrentRiskScore(result.score());
		profile.setRiskLevel(result.level());
		if (!transcript.isEmpty()) {
			profile.setCumulativeGpa(gpa != null ? gpa.min(MAX_STORED_GPA) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
			profile.setTotalCredits(sumEarned(transcript, TranscriptRecord::getCredits));
			profile.setTotalEcts(sumEarned(transcript, TranscriptRecord::getEcts));
		}
		StudentProfile saved = studentProfileRepository.save(profile);

		Instant now = Instant.now();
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

		log.debug("Risk for student {} recalculated: score={}, level={}", studentId, result.score(), result.level());
		return saved;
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

	private void raiseRiskAlerts(StudentProfile profile, RiskLevel previousLevel, RiskEvaluator.Result result, Instant now) {
		String severity = result.level() == RiskLevel.HIGH ? "CRITICAL" : "WARNING";
		String studentName = profile.getUser().getFullName();

		academicAlertRepository.save(AcademicAlert.builder()
				.userId(profile.getUserId())
				.relatedStudentId(profile.getUserId())
				.title("Your academic risk is now " + result.level())
				.message("Your risk score rose to " + result.score() + " (was " + previousLevel + "). "
						+ "Check your absences and current grades, and talk to your advisor.")
				.alertType("RISK_LEVEL_UP")
				.severity(severity)
				.createdAt(now)
				.build());

		if (profile.getAdvisor() != null) {
			academicAlertRepository.save(AcademicAlert.builder()
					.userId(profile.getAdvisor().getId())
					.relatedStudentId(profile.getUserId())
					.title(studentName + " moved to " + result.level() + " risk")
					.message(studentName + "'s risk score rose to " + result.score() + " (was " + previousLevel + ").")
					.alertType("RISK_LEVEL_UP")
					.severity(severity)
					.createdAt(now)
					.build());
		}
	}

}
