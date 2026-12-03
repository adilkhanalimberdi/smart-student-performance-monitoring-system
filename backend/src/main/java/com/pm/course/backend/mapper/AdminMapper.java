package com.pm.course.backend.mapper;

import com.pm.course.backend.dto.response.AdminRiskConfigResponse;
import com.pm.course.backend.dto.response.AdminStudentResponse;
import com.pm.course.backend.dto.response.AdminUserResponse;
import com.pm.course.backend.model.entity.RiskThreshold;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.util.RiskEvaluator;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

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

	public AdminStudentResponse toStudentResponse(StudentProfile profile, SduConnection connection, Map<String, String> datasetErrors,
												boolean syncing) {
		User user = profile.getUser();
		User advisor = profile.getAdvisor();
		return AdminStudentResponse.builder()
				.id(user.getId())
				.fullName(user.getFullName())
				.sduStudentId(user.getSduStudentId())
				.email(user.getEmail())
				.program(profile.getProgram())
				.advisorId(advisor != null ? advisor.getId() : null)
				.advisorName(advisor != null ? advisor.getFullName() : null)
				.cumulativeGpa(profile.getTotalCredits() != null ? profile.getCumulativeGpa() : null)
				.riskScore(profile.getCurrentRiskScore())
				.riskLevel(profile.getRiskLevel())
				.isActive(user.isActive())
				.sduStatus(connection != null ? connection.getStatus() : null)
				.lastSyncAt(connection != null ? connection.getLastSyncAt() : null)
				.lastSyncStatus(connection != null ? connection.getLastSyncStatus() : null)
				.datasetErrors(datasetErrors)
				.syncing(syncing)
				.lastSuccessAt(connection != null ? connection.getLastSuccessAt() : null)
				.failedDatasets(failedDatasets(connection))
				.sduExpiresAt(connection != null ? connection.getExpiresAt() : null)
				.sduExpiresSoon(connection != null && connection.expiresWithin(SduConnection.MONITORING_WINDOW, Instant.now()))
				.build();
	}

	/**
	 * The datasets failing right now, from the summary the sync keeps on the connection.
	 */
	private static List<String> failedDatasets(SduConnection connection) {
		if (connection == null || connection.getLastSyncFailed() == null || connection.getLastSyncFailed().isBlank()) {
			return List.of();
		}
		return Arrays.stream(connection.getLastSyncFailed().split(","))
				.map(String::trim)
				.filter(s -> !s.isEmpty())
				.toList();
	}

	public AdminRiskConfigResponse toRiskConfigResponse(List<RiskThreshold> thresholds) {
		RiskEvaluator.Config config = RiskEvaluator.Config.from(thresholds);

		Instant latestUpdate = thresholds.stream()
				.map(RiskThreshold::getUpdatedAt)
				.max(Instant::compareTo)
				.orElse(null);

		String updatedBy = thresholds.stream()
				.findFirst()
				.map(t -> t.getUpdatedBy() != null ? t.getUpdatedBy().getFullName() : "Admin")
				.orElse("System Default");

		return AdminRiskConfigResponse.builder()
				.absenceWeight(config.absenceWeight())
				.gradeWeight(config.gradeWeight())
				.gpaWeight(config.gpaWeight())
				.mediumThreshold(config.mediumThreshold())
				.highThreshold(config.highThreshold())
				.absenceWarn(config.absenceWarn())
				.absenceCrit(config.absenceCrit())
				.gradeWarn(config.gradeWarn())
				.gradeCrit(config.gradeCrit())
				.gpaWarn(config.gpaWarn())
				.gpaCrit(config.gpaCrit())
				.updatedAt(latestUpdate)
				.updatedBy(updatedBy)
				.build();
	}

}
