package com.pm.course.backend.util;

import com.pm.course.backend.model.entity.Assignment;
import com.pm.course.backend.model.entity.AttendanceRecord;
import com.pm.course.backend.model.enums.AssignmentType;
import com.pm.course.backend.model.enums.AttendanceStatus;
import com.pm.course.backend.model.enums.RiskLevel;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class AcademicMetricsUtilTest {

	@Test
	void calculateCurrentScore_noGradedAssignments_returnsHundredDefault() {
		UUID a1 = UUID.randomUUID();
		Assignment assignment = Assignment.builder()
				.id(a1)
				.title("HW1")
				.type(AssignmentType.HOMEWORK)
				.weight(new BigDecimal("20.00"))
				.maxScore(new BigDecimal("100.00"))
				.build();

		BigDecimal score = AcademicMetricsUtil.calculateCurrentScore(List.of(assignment), Collections.emptyMap());
		assertThat(score).isEqualTo(new BigDecimal("100.00"));
	}

	@Test
	void calculateCurrentScore_weightedCalculation_returnsAccurateScore() {
		UUID a1 = UUID.randomUUID();
		UUID a2 = UUID.randomUUID();

		Assignment hw = Assignment.builder()
				.id(a1)
				.title("HW")
				.type(AssignmentType.HOMEWORK)
				.weight(new BigDecimal("20.00"))
				.maxScore(new BigDecimal("100.00"))
				.build();

		Assignment midterm = Assignment.builder()
				.id(a2)
				.title("Midterm")
				.type(AssignmentType.MIDTERM)
				.weight(new BigDecimal("40.00"))
				.maxScore(new BigDecimal("100.00"))
				.build();

		Map<UUID, BigDecimal> scores = Map.of(
				a1, new BigDecimal("80.00"),
				a2, new BigDecimal("90.00")
		);

		// (80% * 20 + 90% * 40) / (20 + 40) = (1600 + 3600) / 60 = 5200 / 60 = 86.67
		BigDecimal score = AcademicMetricsUtil.calculateCurrentScore(List.of(hw, midterm), scores);
		assertThat(score).isEqualTo(new BigDecimal("86.67"));
	}

	@Test
	void calculateAbsenceRate_variousStatuses_calculatesCorrectRate() {
		AttendanceRecord r1 = AttendanceRecord.builder().status(AttendanceStatus.PRESENT).build();
		AttendanceRecord r2 = AttendanceRecord.builder().status(AttendanceStatus.ABSENT).build();
		AttendanceRecord r3 = AttendanceRecord.builder().status(AttendanceStatus.LATE).build();
		AttendanceRecord r4 = AttendanceRecord.builder().status(AttendanceStatus.PRESENT).build();

		// 1 absent (1.0) + 1 late (0.5) = 1.5 out of 4 = 37.50%
		BigDecimal rate = AcademicMetricsUtil.calculateAbsenceRate(List.of(r1, r2, r3, r4));
		assertThat(rate).isEqualTo(new BigDecimal("37.50"));
	}

	@Test
	void calculateRiskScore_and_determineRiskLevel() {
		// High risk: 40% absence, 50% score, 50% missed
		// risk_score = 0.35 * 40 + 0.45 * (100 - 50) + 0.20 * 50 = 14 + 22.5 + 10 = 46.50 -> MEDIUM
		BigDecimal riskScore = AcademicMetricsUtil.calculateRiskScore(new BigDecimal("40.00"), new BigDecimal("50.00"), new BigDecimal("50.00"));
		assertThat(riskScore).isEqualTo(new BigDecimal("46.50"));
		assertThat(AcademicMetricsUtil.determineRiskLevel(riskScore)).isEqualTo(RiskLevel.MEDIUM);

		// Extreme high risk: 70% absence, 30% score, 80% missed
		// 0.35 * 70 + 0.45 * 70 + 0.20 * 80 = 24.5 + 31.5 + 16 = 72.00 -> HIGH
		BigDecimal highRiskScore = AcademicMetricsUtil.calculateRiskScore(new BigDecimal("70.00"), new BigDecimal("30.00"), new BigDecimal("80.00"));
		assertThat(highRiskScore).isEqualTo(new BigDecimal("72.00"));
		assertThat(AcademicMetricsUtil.determineRiskLevel(highRiskScore)).isEqualTo(RiskLevel.HIGH);
	}

	@Test
	void determineOverallRiskLevel_picksHighestSeverity() {
		assertThat(AcademicMetricsUtil.determineOverallRiskLevel(List.of(RiskLevel.LOW, RiskLevel.MEDIUM)))
				.isEqualTo(RiskLevel.MEDIUM);
		assertThat(AcademicMetricsUtil.determineOverallRiskLevel(List.of(RiskLevel.LOW, RiskLevel.HIGH, RiskLevel.MEDIUM)))
				.isEqualTo(RiskLevel.HIGH);
		assertThat(AcademicMetricsUtil.determineOverallRiskLevel(List.of(RiskLevel.LOW, RiskLevel.LOW)))
				.isEqualTo(RiskLevel.LOW);
	}

}
