package com.pm.course.backend.util;

import com.pm.course.backend.model.entity.RiskThreshold;
import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Risk scoring over SDU data. Each metric is turned into a 0..100 sub-score (0 = no risk, 50 = at the
 * warning cutoff, 100 = at or past the critical cutoff), and the weighted mean of the available metrics
 * is the student's risk score.
 */
public final class RiskEvaluator {

	public static final String ABSENCE = "ABSENCE";
	public static final String CURRENT_GRADE = "CURRENT_GRADE";
	public static final String GPA = "GPA";
	public static final String THRESHOLDS = "THRESHOLDS";

	private static final BigDecimal HUNDRED = new BigDecimal("100");
	private static final BigDecimal FIFTY = new BigDecimal("50");
	private static final BigDecimal MAX_GPA = new BigDecimal("4.00");

	private RiskEvaluator() {
		// Utility class
	}

	/**
	 * Admin-configurable weights (percent, summing to 100) and cutoffs.
	 *
	 * @param absenceWarn absence % at which a course becomes a warning
	 * @param absenceCrit absence % at which a course becomes critical
	 * @param gradeWarn   SDU grade (0..100) below which a course becomes a warning
	 * @param gradeCrit   SDU grade below which a course becomes critical
	 * @param gpaWarn     cumulative GPA below which the student is a warning
	 * @param gpaCrit     cumulative GPA below which the student is critical
	 */
	public record Config(
			BigDecimal absenceWeight,
			BigDecimal gradeWeight,
			BigDecimal gpaWeight,
			BigDecimal absenceWarn,
			BigDecimal absenceCrit,
			BigDecimal gradeWarn,
			BigDecimal gradeCrit,
			BigDecimal gpaWarn,
			BigDecimal gpaCrit,
			BigDecimal mediumThreshold,
			BigDecimal highThreshold
	) {

		public static Config defaults() {
			return new Config(
					new BigDecimal("40.00"), new BigDecimal("40.00"), new BigDecimal("20.00"),
					new BigDecimal("15.00"), new BigDecimal("25.00"),
					new BigDecimal("70.00"), new BigDecimal("50.00"),
					new BigDecimal("2.50"), new BigDecimal("2.00"),
					new BigDecimal("30.00"), new BigDecimal("60.00")
			);
		}

		public static Config from(List<RiskThreshold> thresholds) {
			Config d = defaults();
			if (thresholds == null || thresholds.isEmpty()) {
				return d;
			}
			Map<String, RiskThreshold> byKey = thresholds.stream()
					.collect(Collectors.toMap(RiskThreshold::getMetricKey, Function.identity(), (a, b) -> a));
			RiskThreshold absence = byKey.get(ABSENCE);
			RiskThreshold grade = byKey.get(CURRENT_GRADE);
			RiskThreshold gpa = byKey.get(GPA);
			RiskThreshold levels = byKey.get(THRESHOLDS);
			return new Config(
					absence != null ? absence.getWeight() : d.absenceWeight(),
					grade != null ? grade.getWeight() : d.gradeWeight(),
					gpa != null ? gpa.getWeight() : d.gpaWeight(),
					absence != null ? absence.getWarnValue() : d.absenceWarn(),
					absence != null ? absence.getCritValue() : d.absenceCrit(),
					grade != null ? grade.getWarnValue() : d.gradeWarn(),
					grade != null ? grade.getCritValue() : d.gradeCrit(),
					gpa != null ? gpa.getWarnValue() : d.gpaWarn(),
					gpa != null ? gpa.getCritValue() : d.gpaCrit(),
					levels != null ? levels.getWarnValue() : d.mediumThreshold(),
					levels != null ? levels.getCritValue() : d.highThreshold()
			);
		}

	}

	/**
	 * Inputs for one student; a null metric means SDU has no data for it and it is left out.
	 *
	 * @param maxAbsencePercent highest course absence % in the current period
	 * @param averageGrade      mean SDU grade over current-period courses that have one
	 * @param gpa               cumulative GPA from the transcript
	 */
	public record Inputs(BigDecimal maxAbsencePercent, BigDecimal averageGrade, BigDecimal gpa) {}

	public record Result(BigDecimal score, RiskLevel level) {}

	/**
	 * One metric's part of the risk score: its 0..100 sub-score, and the points it adds to the score (the points of all
	 * metrics sum to the score, up to rounding).
	 */
	public record Contribution(String metric, BigDecimal subScore, BigDecimal points) {}

	/**
	 * The available metrics' shares of the score, largest first; empty when no metric has data.
	 */
	public static List<Contribution> explain(Inputs inputs, Config config) {
		record Part(String metric, BigDecimal weight, BigDecimal subScore) {}
		List<Part> parts = new java.util.ArrayList<>();
		if (inputs.maxAbsencePercent() != null) {
			parts.add(new Part(ABSENCE, config.absenceWeight(),
					higherIsWorse(inputs.maxAbsencePercent(), config.absenceWarn(), config.absenceCrit())));
		}
		if (inputs.averageGrade() != null) {
			parts.add(new Part(CURRENT_GRADE, config.gradeWeight(),
					lowerIsWorse(inputs.averageGrade(), HUNDRED, config.gradeWarn(), config.gradeCrit())));
		}
		if (inputs.gpa() != null && inputs.gpa().signum() > 0) {
			parts.add(new Part(GPA, config.gpaWeight(),
					lowerIsWorse(inputs.gpa(), MAX_GPA, config.gpaWarn(), config.gpaCrit())));
		}
		BigDecimal totalWeight = parts.stream().map(Part::weight).reduce(BigDecimal.ZERO, BigDecimal::add);
		if (totalWeight.signum() == 0) {
			return List.of();
		}
		return parts.stream()
				.map(p -> new Contribution(p.metric(), p.subScore().setScale(2, RoundingMode.HALF_UP),
						p.weight().multiply(p.subScore()).divide(totalWeight, 2, RoundingMode.HALF_UP)))
				.sorted(java.util.Comparator.comparing(Contribution::points).reversed())
				.toList();
	}

	/**
	 * How a metric's sub-score reads: 100 is at or past the critical cutoff, 50 or more past the warning cutoff.
	 */
	public static RiskLevel levelOfSubScore(BigDecimal subScore) {
		if (subScore.compareTo(HUNDRED) >= 0) {
			return RiskLevel.HIGH;
		}
		return subScore.compareTo(FIFTY) >= 0 ? RiskLevel.MEDIUM : RiskLevel.LOW;
	}

	public static Result evaluate(Inputs inputs, Config config) {
		BigDecimal weighted = BigDecimal.ZERO;
		BigDecimal totalWeight = BigDecimal.ZERO;

		if (inputs.maxAbsencePercent() != null) {
			weighted = weighted.add(config.absenceWeight().multiply(
					higherIsWorse(inputs.maxAbsencePercent(), config.absenceWarn(), config.absenceCrit())));
			totalWeight = totalWeight.add(config.absenceWeight());
		}
		if (inputs.averageGrade() != null) {
			weighted = weighted.add(config.gradeWeight().multiply(
					lowerIsWorse(inputs.averageGrade(), HUNDRED, config.gradeWarn(), config.gradeCrit())));
			totalWeight = totalWeight.add(config.gradeWeight());
		}
		if (inputs.gpa() != null && inputs.gpa().signum() > 0) {
			weighted = weighted.add(config.gpaWeight().multiply(
					lowerIsWorse(inputs.gpa(), MAX_GPA, config.gpaWarn(), config.gpaCrit())));
			totalWeight = totalWeight.add(config.gpaWeight());
		}

		if (totalWeight.signum() == 0) {
			return new Result(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), RiskLevel.LOW);
		}
		BigDecimal score = weighted.divide(totalWeight, 2, RoundingMode.HALF_UP);
		return new Result(score, levelOf(score, config));
	}

	public static RiskLevel levelOf(BigDecimal score, Config config) {
		if (score.compareTo(config.highThreshold()) >= 0) {
			return RiskLevel.HIGH;
		}
		if (score.compareTo(config.mediumThreshold()) >= 0) {
			return RiskLevel.MEDIUM;
		}
		return RiskLevel.LOW;
	}

	/**
	 * Risk indicator of one course in the current period.
	 */
	public static RiskLevel courseLevel(BigDecimal absencePercent, BigDecimal grade, Config config) {
		RiskLevel byAbsence = RiskLevel.LOW;
		if (absencePercent != null) {
			if (absencePercent.compareTo(config.absenceCrit()) >= 0) {
				byAbsence = RiskLevel.HIGH;
			} else if (absencePercent.compareTo(config.absenceWarn()) >= 0) {
				byAbsence = RiskLevel.MEDIUM;
			}
		}
		RiskLevel byGrade = RiskLevel.LOW;
		if (grade != null) {
			if (grade.compareTo(config.gradeCrit()) < 0) {
				byGrade = RiskLevel.HIGH;
			} else if (grade.compareTo(config.gradeWarn()) < 0) {
				byGrade = RiskLevel.MEDIUM;
			}
		}
		return byAbsence.compareTo(byGrade) >= 0 ? byAbsence : byGrade;
	}

	/**
	 * 0 at value 0, 50 at warn, 100 at crit and beyond.
	 */
	static BigDecimal higherIsWorse(BigDecimal value, BigDecimal warn, BigDecimal crit) {
		if (value.signum() <= 0) {
			return BigDecimal.ZERO;
		}
		if (value.compareTo(crit) >= 0) {
			return HUNDRED;
		}
		if (value.compareTo(warn) <= 0) {
			return ratio(value, warn).multiply(FIFTY);
		}
		return FIFTY.add(ratio(value.subtract(warn), crit.subtract(warn)).multiply(FIFTY));
	}

	/**
	 * 0 at best, 50 at warn, 100 at crit and below.
	 */
	static BigDecimal lowerIsWorse(BigDecimal value, BigDecimal best, BigDecimal warn, BigDecimal crit) {
		if (value.compareTo(best) >= 0) {
			return BigDecimal.ZERO;
		}
		if (value.compareTo(crit) <= 0) {
			return HUNDRED;
		}
		if (value.compareTo(warn) >= 0) {
			return ratio(best.subtract(value), best.subtract(warn)).multiply(FIFTY);
		}
		return FIFTY.add(ratio(warn.subtract(value), warn.subtract(crit)).multiply(FIFTY));
	}

	private static BigDecimal ratio(BigDecimal numerator, BigDecimal denominator) {
		if (denominator.signum() <= 0) {
			return BigDecimal.ONE;
		}
		return numerator.divide(denominator, 6, RoundingMode.HALF_UP);
	}

}
