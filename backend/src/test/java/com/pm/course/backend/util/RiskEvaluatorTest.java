package com.pm.course.backend.util;

import com.pm.course.backend.model.entity.RiskThreshold;
import com.pm.course.backend.model.enums.RiskLevel;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RiskEvaluatorTest {

	private final RiskEvaluator.Config config = RiskEvaluator.Config.defaults();

	@Test
	void goodStudent_isLowRisk() {
		RiskEvaluator.Result result = RiskEvaluator.evaluate(
				new RiskEvaluator.Inputs(new BigDecimal("2"), new BigDecimal("92"), new BigDecimal("3.70")), config);

		assertThat(result.level()).isEqualTo(RiskLevel.LOW);
		assertThat(result.score()).isLessThan(new BigDecimal("30"));
	}

	@Test
	void absencesPastCriticalAndLowGrades_isHighRisk() {
		RiskEvaluator.Result result = RiskEvaluator.evaluate(
				new RiskEvaluator.Inputs(new BigDecimal("30"), new BigDecimal("45"), new BigDecimal("1.90")), config);

		assertThat(result.level()).isEqualTo(RiskLevel.HIGH);
		assertThat(result.score()).isEqualByComparingTo("100.00");
	}

	@Test
	void missingMetrics_areLeftOutAndWeightsRenormalized() {
		RiskEvaluator.Result onlyAbsence = RiskEvaluator.evaluate(
				new RiskEvaluator.Inputs(new BigDecimal("25"), null, null), config);
		RiskEvaluator.Result nothing = RiskEvaluator.evaluate(new RiskEvaluator.Inputs(null, null, null), config);

		assertThat(onlyAbsence.score()).isEqualByComparingTo("100.00");
		assertThat(nothing.score()).isEqualByComparingTo("0.00");
		assertThat(nothing.level()).isEqualTo(RiskLevel.LOW);
	}

	@Test
	void subScores_are50AtWarningCutoff() {
		assertThat(RiskEvaluator.higherIsWorse(new BigDecimal("15"), new BigDecimal("15"), new BigDecimal("25")))
				.isEqualByComparingTo("50");
		assertThat(RiskEvaluator.higherIsWorse(new BigDecimal("20"), new BigDecimal("15"), new BigDecimal("25")))
				.isEqualByComparingTo("75");
		assertThat(RiskEvaluator.lowerIsWorse(new BigDecimal("70"), new BigDecimal("100"), new BigDecimal("70"), new BigDecimal("50")))
				.isEqualByComparingTo("50");
		assertThat(RiskEvaluator.lowerIsWorse(new BigDecimal("100"), new BigDecimal("100"), new BigDecimal("70"), new BigDecimal("50")))
				.isEqualByComparingTo("0");
	}

	@Test
	void courseLevel_takesWorseOfAbsenceAndGrade() {
		assertThat(RiskEvaluator.courseLevel(new BigDecimal("5"), new BigDecimal("90"), config)).isEqualTo(RiskLevel.LOW);
		assertThat(RiskEvaluator.courseLevel(new BigDecimal("16"), new BigDecimal("90"), config)).isEqualTo(RiskLevel.MEDIUM);
		assertThat(RiskEvaluator.courseLevel(new BigDecimal("5"), new BigDecimal("40"), config)).isEqualTo(RiskLevel.HIGH);
		assertThat(RiskEvaluator.courseLevel(null, null, config)).isEqualTo(RiskLevel.LOW);
	}

	@Test
	void config_readsAdminThresholds() {
		RiskThreshold absence = RiskThreshold.builder()
				.metricKey(RiskEvaluator.ABSENCE)
				.weight(new BigDecimal("70"))
				.warnValue(new BigDecimal("10"))
				.critValue(new BigDecimal("20"))
				.build();
		RiskThreshold levels = RiskThreshold.builder()
				.metricKey(RiskEvaluator.THRESHOLDS)
				.weight(BigDecimal.ZERO)
				.warnValue(new BigDecimal("20"))
				.critValue(new BigDecimal("40"))
				.build();

		RiskEvaluator.Config custom = RiskEvaluator.Config.from(List.of(absence, levels));

		assertThat(custom.absenceWeight()).isEqualByComparingTo("70");
		assertThat(custom.absenceCrit()).isEqualByComparingTo("20");
		assertThat(custom.gradeWeight()).isEqualByComparingTo(config.gradeWeight());
		assertThat(RiskEvaluator.levelOf(new BigDecimal("25"), custom)).isEqualTo(RiskLevel.MEDIUM);
		assertThat(RiskEvaluator.levelOf(new BigDecimal("25"), config)).isEqualTo(RiskLevel.LOW);
	}

	@Test
	void explain_partsAddUpToTheScore_largestFirst() {
		RiskEvaluator.Inputs inputs = new RiskEvaluator.Inputs(new BigDecimal("20"), new BigDecimal("80"), new BigDecimal("3.00"));

		List<RiskEvaluator.Contribution> parts = RiskEvaluator.explain(inputs, config);
		BigDecimal sum = parts.stream().map(RiskEvaluator.Contribution::points).reduce(BigDecimal.ZERO, BigDecimal::add);

		assertThat(parts).extracting(RiskEvaluator.Contribution::metric)
				.containsExactly(RiskEvaluator.ABSENCE, RiskEvaluator.CURRENT_GRADE, RiskEvaluator.GPA);
		assertThat(sum).isCloseTo(RiskEvaluator.evaluate(inputs, config).score(), org.assertj.core.data.Offset.offset(new BigDecimal("0.02")));
		assertThat(RiskEvaluator.levelOfSubScore(parts.get(0).subScore())).isEqualTo(RiskLevel.MEDIUM);
	}

	@Test
	void explain_leavesOutMetricsWithoutData() {
		assertThat(RiskEvaluator.explain(new RiskEvaluator.Inputs(null, new BigDecimal("40"), null), config))
				.singleElement()
				.satisfies(c -> {
					assertThat(c.metric()).isEqualTo(RiskEvaluator.CURRENT_GRADE);
					assertThat(c.points()).isEqualByComparingTo("100.00");
					assertThat(RiskEvaluator.levelOfSubScore(c.subScore())).isEqualTo(RiskLevel.HIGH);
				});
		assertThat(RiskEvaluator.explain(new RiskEvaluator.Inputs(null, null, null), config)).isEmpty();
	}

}
