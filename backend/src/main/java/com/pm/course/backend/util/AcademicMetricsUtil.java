package com.pm.course.backend.util;

import com.pm.course.backend.model.entity.Assignment;
import com.pm.course.backend.model.entity.AttendanceRecord;
import com.pm.course.backend.model.enums.AttendanceStatus;
import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class AcademicMetricsUtil {

	private static final BigDecimal DEFAULT_SCORE = new BigDecimal("100.00");
	private static final BigDecimal HUNDRED = new BigDecimal("100");
	private static final BigDecimal WEIGHT_ABSENCE = new BigDecimal("0.35");
	private static final BigDecimal WEIGHT_SCORE = new BigDecimal("0.45");
	private static final BigDecimal WEIGHT_MISSED = new BigDecimal("0.20");
	private static final BigDecimal HIGH_RISK_THRESHOLD = new BigDecimal("65.0");
	private static final BigDecimal MEDIUM_RISK_THRESHOLD = new BigDecimal("30.0");

	private AcademicMetricsUtil() {
		// Utility class
	}

	public static BigDecimal calculateCurrentScore(List<Assignment> assignments, Map<UUID, BigDecimal> scores) {
		BigDecimal totalGradedWeight = BigDecimal.ZERO;
		BigDecimal weightedScoreSum = BigDecimal.ZERO;

		for (Assignment a : assignments) {
			BigDecimal score = scores.get(a.getId());
			if (score != null && a.getMaxScore().compareTo(BigDecimal.ZERO) > 0) {
				BigDecimal percentage = score.divide(a.getMaxScore(), 4, RoundingMode.HALF_UP).multiply(HUNDRED);
				weightedScoreSum = weightedScoreSum.add(percentage.multiply(a.getWeight()));
				totalGradedWeight = totalGradedWeight.add(a.getWeight());
			}
		}

		if (totalGradedWeight.compareTo(BigDecimal.ZERO) > 0) {
			return weightedScoreSum.divide(totalGradedWeight, 2, RoundingMode.HALF_UP);
		}
		return DEFAULT_SCORE;
	}

	public static int countMissedAssignments(List<Assignment> assignments, Map<UUID, BigDecimal> scores, LocalDate referenceDate) {
		int missed = 0;
		for (Assignment a : assignments) {
			BigDecimal score = scores.get(a.getId());
			if (score == null && a.getDueDate() != null && a.getDueDate().isBefore(referenceDate)) {
				missed++;
			}
		}
		return missed;
	}

	public static BigDecimal calculateAbsenceRate(List<AttendanceRecord> records) {
		if (records == null || records.isEmpty()) {
			return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
		}

		BigDecimal absentPoints = BigDecimal.ZERO;
		for (AttendanceRecord ar : records) {
			if (ar.getStatus() == AttendanceStatus.ABSENT) {
				absentPoints = absentPoints.add(BigDecimal.ONE);
			} else if (ar.getStatus() == AttendanceStatus.LATE) {
				absentPoints = absentPoints.add(new BigDecimal("0.5"));
			}
		}

		return absentPoints.divide(BigDecimal.valueOf(records.size()), 4, RoundingMode.HALF_UP)
				.multiply(HUNDRED)
				.setScale(2, RoundingMode.HALF_UP);
	}

	public static BigDecimal calculateRiskScore(BigDecimal absenceRate, BigDecimal currentScore, BigDecimal missedAssignmentsPct) {
		return WEIGHT_ABSENCE.multiply(absenceRate)
				.add(WEIGHT_SCORE.multiply(HUNDRED.subtract(currentScore)))
				.add(WEIGHT_MISSED.multiply(missedAssignmentsPct))
				.setScale(2, RoundingMode.HALF_UP);
	}

	public static RiskLevel determineRiskLevel(BigDecimal riskScore) {
		if (riskScore.compareTo(HIGH_RISK_THRESHOLD) >= 0) {
			return RiskLevel.HIGH;
		} else if (riskScore.compareTo(MEDIUM_RISK_THRESHOLD) >= 0) {
			return RiskLevel.MEDIUM;
		}
		return RiskLevel.LOW;
	}

	public static RiskLevel determineOverallRiskLevel(List<RiskLevel> indicators) {
		if (indicators == null || indicators.isEmpty()) {
			return RiskLevel.LOW;
		}
		if (indicators.contains(RiskLevel.HIGH)) {
			return RiskLevel.HIGH;
		}
		if (indicators.contains(RiskLevel.MEDIUM)) {
			return RiskLevel.MEDIUM;
		}
		return RiskLevel.LOW;
	}

}
