package com.pm.course.backend.mapper;

import com.pm.course.backend.dto.response.AdminCourseResponse;
import com.pm.course.backend.dto.response.AdminOfferingResponse;
import com.pm.course.backend.dto.response.AdminRiskConfigResponse;
import com.pm.course.backend.dto.response.AdminUserResponse;
import com.pm.course.backend.model.entity.Course;
import com.pm.course.backend.model.entity.CourseOffering;
import com.pm.course.backend.model.entity.RiskThreshold;
import com.pm.course.backend.model.entity.User;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
public class AdminMapper {

	public AdminUserResponse toUserResponse(User user) {
		return AdminUserResponse.builder()
				.id(user.getId())
				.username(user.getUsername())
				.email(user.getEmail())
				.fullName(user.getFullName())
				.role(user.getRole())
				.isActive(user.isActive())
				.createdAt(user.getCreatedAt())
				.build();
	}

	public AdminCourseResponse toCourseResponse(Course course) {
		return AdminCourseResponse.builder()
				.id(course.getId())
				.code(course.getCode())
				.name(course.getName())
				.description(course.getDescription())
				.credits(course.getCredits())
				.build();
	}

	public AdminOfferingResponse toOfferingResponse(CourseOffering offering, long enrollmentCount) {
		return AdminOfferingResponse.builder()
				.id(offering.getId())
				.courseId(offering.getCourse().getId())
				.courseCode(offering.getCourse().getCode())
				.courseName(offering.getCourse().getName())
				.teacherId(offering.getTeacher().getId())
				.teacherName(offering.getTeacher().getFullName())
				.teacherUsername(offering.getTeacher().getUsername())
				.termName(offering.getTermName())
				.section(offering.getSection())
				.enrollmentCount(enrollmentCount)
				.build();
	}

	public AdminRiskConfigResponse toRiskConfigResponse(List<RiskThreshold> thresholds) {
		if (thresholds == null || thresholds.isEmpty()) {
			return AdminRiskConfigResponse.builder()
					.attendanceWeight(new BigDecimal("40.00"))
					.scoreWeight(new BigDecimal("45.00"))
					.missedWeight(new BigDecimal("15.00"))
					.mediumThreshold(new BigDecimal("30.00"))
					.highThreshold(new BigDecimal("60.00"))
					.attendanceWarn(new BigDecimal("75.00"))
					.attendanceCrit(new BigDecimal("65.00"))
					.scoreWarn(new BigDecimal("65.00"))
					.scoreCrit(new BigDecimal("55.00"))
					.updatedAt(Instant.now())
					.updatedBy("System Default")
					.build();
		}

		Map<String, RiskThreshold> map = thresholds.stream()
				.collect(Collectors.toMap(RiskThreshold::getMetricKey, t -> t, (a, b) -> a));

		RiskThreshold att = map.get("ATTENDANCE");
		RiskThreshold score = map.get("CURRENT_SCORE");
		RiskThreshold missed = map.get("MISSED_ASSIGNMENTS");
		RiskThreshold thresholdsEntry = map.get("THRESHOLDS");

		BigDecimal attWeight = att != null ? att.getWeight() : new BigDecimal("40.00");
		BigDecimal attWarn = att != null ? att.getWarnValue() : new BigDecimal("75.00");
		BigDecimal attCrit = att != null ? att.getCritValue() : new BigDecimal("65.00");

		BigDecimal scoreWeight = score != null ? score.getWeight() : new BigDecimal("45.00");
		BigDecimal scoreWarn = score != null ? score.getWarnValue() : new BigDecimal("65.00");
		BigDecimal scoreCrit = score != null ? score.getCritValue() : new BigDecimal("55.00");

		BigDecimal missedWeight = missed != null ? missed.getWeight() : new BigDecimal("15.00");

		BigDecimal medThreshold = thresholdsEntry != null ? thresholdsEntry.getWarnValue() : new BigDecimal("30.00");
		BigDecimal highThreshold = thresholdsEntry != null ? thresholdsEntry.getCritValue() : new BigDecimal("60.00");

		Instant latestUpdate = thresholds.stream()
				.map(RiskThreshold::getUpdatedAt)
				.max(Instant::compareTo)
				.orElse(Instant.now());

		String updatedBy = thresholds.stream()
				.findFirst()
				.map(t -> t.getUpdatedBy() != null ? t.getUpdatedBy().getFullName() : "Admin")
				.orElse("Admin");

		return AdminRiskConfigResponse.builder()
				.attendanceWeight(attWeight)
				.scoreWeight(scoreWeight)
				.missedWeight(missedWeight)
				.mediumThreshold(medThreshold)
				.highThreshold(highThreshold)
				.attendanceWarn(attWarn)
				.attendanceCrit(attCrit)
				.scoreWarn(scoreWarn)
				.scoreCrit(scoreCrit)
				.updatedAt(latestUpdate)
				.updatedBy(updatedBy)
				.build();
	}

}
