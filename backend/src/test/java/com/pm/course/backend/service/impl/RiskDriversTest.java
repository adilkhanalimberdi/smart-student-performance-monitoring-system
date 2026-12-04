package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.response.RiskDriverResponse;
import com.pm.course.backend.dto.response.RiskLevelsResponse;
import com.pm.course.backend.model.entity.StudentAttendance;
import com.pm.course.backend.model.entity.StudentGrade;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.util.RiskEvaluator;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RiskDriversTest {

	@Test
	void namesTheCourseWithMostAbsencesAndTheLowestGrade_ofTheCurrentTermOnly() {
		List<StudentAttendance> absences = List.of(
				absence(2026, 1, "INF 202", "22"), absence(2026, 1, "CSS 216", "5"), absence(2025, 2, "OLD 100", "40"));
		List<StudentGrade> grades = List.of(
				grade(2026, 1, "INF 202", "81"), grade(2026, 1, "CSS 216", "62"), grade(2025, 2, "OLD 100", "10"));

		List<RiskDriverResponse> drivers = StudentDataServiceImpl.riskDrivers(
				RiskServiceImpl.basis(grades, absences, new BigDecimal("3.10")), RiskEvaluator.Config.defaults());

		assertThat(drivers).hasSize(3);
		RiskDriverResponse top = drivers.get(0);
		assertThat(top.metric()).isEqualTo(RiskEvaluator.ABSENCE);
		assertThat(top.course()).isEqualTo("INF 202");
		assertThat(top.courseValue()).isEqualByComparingTo("22");
		assertThat(top.level()).isEqualTo(RiskLevel.MEDIUM);
		RiskDriverResponse grade = drivers.stream().filter(d -> d.metric().equals(RiskEvaluator.CURRENT_GRADE)).findFirst().orElseThrow();
		assertThat(grade.course()).isEqualTo("CSS 216");
		assertThat(grade.value()).isEqualByComparingTo("71.50");
		assertThat(drivers.stream().filter(d -> d.metric().equals(RiskEvaluator.GPA)).findFirst().orElseThrow().course()).isNull();
	}

	@Test
	void riskLevelsCarryTheFormulasMediumAndHighThresholds() {
		RiskEvaluator.Config config = RiskEvaluator.Config.defaults();

		RiskLevelsResponse levels = StudentDataServiceImpl.riskLevels(config);

		assertThat(levels.medium()).isEqualByComparingTo(config.mediumThreshold());
		assertThat(levels.high()).isEqualByComparingTo(config.highThreshold());
		assertThat(levels.medium()).isLessThan(levels.high());
	}

	private static StudentAttendance absence(int year, int term, String lesson, String percent) {
		return StudentAttendance.builder().year(year).term(term).lesson(lesson).absencePercent(new BigDecimal(percent)).build();
	}

	private static StudentGrade grade(int year, int term, String lesson, String value) {
		return StudentGrade.builder().year(year).term(term).lesson(lesson).grade(new BigDecimal(value)).build();
	}

}
