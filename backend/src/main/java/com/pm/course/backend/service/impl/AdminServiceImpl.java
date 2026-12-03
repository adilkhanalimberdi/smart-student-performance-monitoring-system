package com.pm.course.backend.service.impl;

import com.pm.course.backend.model.entity.SduSyncDataset;
import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminUpdateUserRequest;
import com.pm.course.backend.dto.request.AdminRiskConfigRequest;
import com.pm.course.backend.dto.response.AdminOverviewStatsResponse;
import com.pm.course.backend.dto.response.AdminPasswordResetResponse;
import com.pm.course.backend.dto.response.AdminRiskConfigResponse;
import com.pm.course.backend.dto.response.AdminStudentResponse;
import com.pm.course.backend.dto.response.AdminUserResponse;
import com.pm.course.backend.dto.response.SduStatusResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.mapper.AdminMapper;
import com.pm.course.backend.model.entity.RiskThreshold;
import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncMode;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.AdminService;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.util.PasswordGenerator;
import com.pm.course.backend.util.RiskEvaluator;
import com.pm.course.backend.dto.request.AdminStudentFilter;
import com.pm.course.backend.dto.request.AdminUserFilter;
import com.pm.course.backend.repository.StudentProfileSpecifications;
import com.pm.course.backend.repository.UserSpecifications;
import com.pm.course.backend.util.PageRequests;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Collection;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminServiceImpl implements AdminService {

	private static final BigDecimal HUNDRED = new BigDecimal("100");

	private final UserRepository userRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final SduConnectionRepository sduConnectionRepository;
	private final SduSyncDatasetRepository sduSyncDatasetRepository;
	private final RiskThresholdRepository riskThresholdRepository;
	private final PasswordEncoder passwordEncoder;
	private final AdminMapper adminMapper;
	private final SduSyncService sduSyncService;

	@Override
	@Transactional(readOnly = true)
	public AdminOverviewStatsResponse getOverviewStats() {
		return AdminOverviewStatsResponse.builder()
				.studentCount(userRepository.countByRole(UserRole.STUDENT))
				.advisorCount(userRepository.countByRole(UserRole.ADVISOR))
				.adminCount(userRepository.countByRole(UserRole.ADMIN))
				.activeAccountsCount(userRepository.countByIsActiveTrue())
				.totalAccountsCount(userRepository.count())
				.sduConnectedCount(sduConnectionRepository.countByStatus(SduConnectionStatus.CONNECTED))
				.sduReconnectNeededCount(sduConnectionRepository.countByStatus(SduConnectionStatus.EXPIRED)
						+ sduConnectionRepository.countByStatus(SduConnectionStatus.RECONNECT_REQUIRED))
				.sduExpiringSoonCount(sduConnectionRepository.countByStatusAndExpiresAtBetween(SduConnectionStatus.CONNECTED,
						Instant.now(), Instant.now().plus(SduConnection.MONITORING_WINDOW)))
				.syncFailedCount(sduConnectionRepository.countByLastSyncStatus(SyncStatus.FAILED))
				.unassignedStudentsCount(studentProfileRepository.countByAdvisorIsNull())
				.highRiskStudentsCount(studentProfileRepository.countByRiskLevel(RiskLevel.HIGH))
				.mediumRiskStudentsCount(studentProfileRepository.countByRiskLevel(RiskLevel.MEDIUM))
				.build();
	}

	@Override
	@Transactional(readOnly = true)
	public Page<AdminUserResponse> getUsers(AdminUserFilter filter) {
		Specification<User> spec = PageRequests.allOf(
				UserSpecifications.matches(filter.search()),
				UserSpecifications.hasRole(filter.role()),
				UserSpecifications.isActive(filter.isActive()));
		return userRepository.findAll(spec, PageRequests.of(filter.page(), filter.size(),
						Sort.by(Sort.Direction.DESC, "createdAt"), "id"))
				.map(adminMapper::toUserResponse);
	}

	@Override
	@Transactional
	public AdminUserResponse createUser(AdminCreateUserRequest request) {
		if (request.role() == UserRole.STUDENT) {
			throw new IllegalArgumentException("Students sign in with SDU and cannot be created by hand");
		}
		if (userRepository.existsByUsername(request.username())) {
			throw new IllegalStateException("Username already taken: " + request.username());
		}
		if (userRepository.existsByEmail(request.email())) {
			throw new IllegalStateException("Email already registered: " + request.email());
		}

		User user = User.builder()
				.username(request.username().trim())
				.email(request.email().trim().toLowerCase())
				.fullName(request.fullName().trim())
				.password(passwordEncoder.encode(request.password()))
				.role(request.role())
				.isActive(true)
				.build();

		User savedUser = userRepository.save(user);
		log.info("Created user '{}' with role {}", savedUser.getUsername(), savedUser.getRole());
		return adminMapper.toUserResponse(savedUser);
	}

	@Override
	@Transactional
	public AdminUserResponse updateUser(UUID userId, AdminUpdateUserRequest request) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
		if (user.getRole() == UserRole.STUDENT) {
			throw new IllegalArgumentException("A student's name and email come from SDU and cannot be edited");
		}
		String email = request.email().trim().toLowerCase();
		if (userRepository.existsByEmailAndIdNot(email, userId)) {
			throw new IllegalStateException("Email already registered: " + email);
		}
		user.setFullName(request.fullName().trim());
		user.setEmail(email);
		User saved = userRepository.save(user);
		log.info("Updated staff account '{}'", saved.getUsername());
		return adminMapper.toUserResponse(saved);
	}

	@Override
	@Transactional
	public AdminUserResponse toggleUserStatus(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

		user.setActive(!user.isActive());
		User updated = userRepository.save(user);
		log.info("Toggled user status for '{}' to isActive={}", updated.getUsername(), updated.isActive());
		return adminMapper.toUserResponse(updated);
	}

	@Override
	@Transactional
	public AdminPasswordResetResponse resetPassword(UUID userId) {
		User user = userRepository.findById(userId)
				.orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));
		if (user.getRole() == UserRole.STUDENT) {
			throw new IllegalArgumentException("Students sign in with SDU and have no password");
		}

		String password = PasswordGenerator.generate();
		user.setPassword(passwordEncoder.encode(password));
		userRepository.save(user);
		log.info("Password reset for '{}'", user.getUsername());
		return new AdminPasswordResetResponse(user.getUsername(), password);
	}

	@Override
	@Transactional(readOnly = true)
	public Page<AdminStudentResponse> getStudents(AdminStudentFilter filter) {
		Sort order = "name".equals(filter.sort())
				? Sort.by("user.fullName")
				: Sort.by(Sort.Direction.DESC, "currentRiskScore");
		Specification<StudentProfile> spec = PageRequests.allOf(
				StudentProfileSpecifications.fetchUserAndAdvisor(),
				StudentProfileSpecifications.matches(filter.search()),
				filter.advisorId() != null ? StudentProfileSpecifications.advisedBy(filter.advisorId()) : null,
				StudentProfileSpecifications.hasAdvisor(filter.hasAdvisor()),
				StudentProfileSpecifications.withConnectionStatus(filter.sduStatus(), filter.isNeverConnected()),
				filter.isExpiringSoon() ? StudentProfileSpecifications.withAccessEndingSoon(Instant.now()) : null,
				filter.hasFailedSync() ? StudentProfileSpecifications.withFailedLastSync() : null);
		Page<StudentProfile> page = studentProfileRepository.findAll(spec,
				PageRequests.of(filter.page(), filter.size(), order, "userId"));
		// Connections of this page only, not of every student
		Map<UUID, SduConnection> connections = sduConnectionRepository
				.findAllById(page.getContent().stream().map(StudentProfile::getUserId).toList()).stream()
				.collect(Collectors.toMap(SduConnection::getUserId, Function.identity()));
		Map<UUID, Map<String, String>> errors = datasetErrors(connections.keySet());
		return page.map(p -> adminMapper.toStudentResponse(p, connections.get(p.getUserId()),
				errors.getOrDefault(p.getUserId(), Map.of()), sduSyncService.isSyncing(p.getUserId())));
	}

	private Map<UUID, Map<String, String>> datasetErrors(Collection<UUID> studentIds) {
		return sduSyncDatasetRepository.findByIdStudentIdIn(studentIds).stream()
				.filter(dataset -> dataset.getErrorCode() != null)
				.collect(Collectors.groupingBy(dataset -> dataset.getId().getStudentId(),
						Collectors.toMap(dataset -> dataset.getId().getDataset(), SduSyncDataset::getErrorCode)));
	}

	@Override
	@Transactional
	public AdminStudentResponse assignAdvisor(UUID studentId, AdminAssignAdvisorRequest request) {
		StudentProfile profile = studentProfileRepository.findByUserId(studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + studentId));

		User advisor = null;
		if (request.advisorId() != null) {
			advisor = userRepository.findById(request.advisorId())
					.orElseThrow(() -> new ResourceNotFoundException("Advisor not found with id: " + request.advisorId()));
			if (advisor.getRole() != UserRole.ADVISOR) {
				throw new IllegalArgumentException("Selected user is not an advisor: " + advisor.getUsername());
			}
		}

		profile.setAdvisor(advisor);
		StudentProfile saved = studentProfileRepository.save(profile);
		log.info("Assigned advisor {} to student {}", advisor != null ? advisor.getUsername() : "none", studentId);
		return adminMapper.toStudentResponse(saved, sduConnectionRepository.findById(studentId).orElse(null),
				datasetErrors(List.of(studentId)).getOrDefault(studentId, Map.of()), sduSyncService.isSyncing(studentId));
	}

	@Override
	public void requestStudentSync(UUID studentId) {
		SduConnection connection = sduConnectionRepository.findById(studentId)
				.orElseThrow(() -> new SduConnectionException(HttpStatus.CONFLICT, "sdu_not_connected",
						"This student has not connected SDU"));
		if (!connection.isUsable(Instant.now())) {
			throw new SduConnectionException(HttpStatus.CONFLICT, "sdu_reconnect_required",
					"The student's SDU connection has expired; they have to sign in with SDU again");
		}
		sduSyncService.syncAsync(studentId, SyncMode.FULL);
	}

	@Override
	public SduStatusResponse getStudentSdu(UUID studentId) {
		if (!studentProfileRepository.existsById(studentId)) {
			throw new ResourceNotFoundException("Student not found with id: " + studentId);
		}
		return sduSyncService.getStatus(studentId);
	}

	@Override
	@Transactional(readOnly = true)
	public AdminRiskConfigResponse getRiskConfig() {
		List<RiskThreshold> thresholds = riskThresholdRepository.findAll();
		return adminMapper.toRiskConfigResponse(thresholds);
	}

	@Override
	@Transactional
	public AdminRiskConfigResponse updateRiskConfig(AdminRiskConfigRequest request, String adminUsername) {
		BigDecimal totalWeight = request.absenceWeight().add(request.gradeWeight()).add(request.gpaWeight());
		if (totalWeight.compareTo(HUNDRED) != 0) {
			throw new IllegalArgumentException("Weights must sum to 100% (currently: " + totalWeight + "%)");
		}
		if (request.absenceWarn().compareTo(request.absenceCrit()) >= 0) {
			throw new IllegalArgumentException("Absence warning cutoff must be below the critical cutoff");
		}
		if (request.gradeWarn().compareTo(request.gradeCrit()) <= 0) {
			throw new IllegalArgumentException("Grade warning cutoff must be above the critical cutoff");
		}
		if (request.gpaWarn().compareTo(request.gpaCrit()) <= 0) {
			throw new IllegalArgumentException("GPA warning cutoff must be above the critical cutoff");
		}
		if (request.mediumThreshold().compareTo(request.highThreshold()) >= 0) {
			throw new IllegalArgumentException("Medium risk threshold must be below the high risk threshold");
		}

		User admin = userRepository.findByUsername(adminUsername)
				.orElseThrow(() -> new ResourceNotFoundException("Admin not found: " + adminUsername));

		saveOrUpdateThreshold(RiskEvaluator.ABSENCE, request.absenceWeight(), request.absenceWarn(), request.absenceCrit(), admin);
		saveOrUpdateThreshold(RiskEvaluator.CURRENT_GRADE, request.gradeWeight(), request.gradeWarn(), request.gradeCrit(), admin);
		saveOrUpdateThreshold(RiskEvaluator.GPA, request.gpaWeight(), request.gpaWarn(), request.gpaCrit(), admin);
		saveOrUpdateThreshold(RiskEvaluator.THRESHOLDS, BigDecimal.ZERO, request.mediumThreshold(), request.highThreshold(), admin);

		log.info("Risk configuration updated by admin '{}'", adminUsername);
		return getRiskConfig();
	}

	private void saveOrUpdateThreshold(String metricKey, BigDecimal weight, BigDecimal warnVal, BigDecimal critVal, User admin) {
		RiskThreshold threshold = riskThresholdRepository.findByMetricKey(metricKey).orElse(null);
		if (threshold == null) {
			threshold = RiskThreshold.builder()
					.metricKey(metricKey)
					.weight(weight.setScale(2, RoundingMode.HALF_UP))
					.warnValue(warnVal.setScale(2, RoundingMode.HALF_UP))
					.critValue(critVal.setScale(2, RoundingMode.HALF_UP))
					.updatedBy(admin)
					.build();
		} else {
			threshold.setWeight(weight.setScale(2, RoundingMode.HALF_UP));
			threshold.setWarnValue(warnVal.setScale(2, RoundingMode.HALF_UP));
			threshold.setCritValue(critVal.setScale(2, RoundingMode.HALF_UP));
			threshold.setUpdatedBy(admin);
		}
		riskThresholdRepository.save(threshold);
	}

}
