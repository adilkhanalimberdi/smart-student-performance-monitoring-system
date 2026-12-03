package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminRiskConfigRequest;
import com.pm.course.backend.dto.response.AdminOverviewStatsResponse;
import com.pm.course.backend.dto.response.AdminPasswordResetResponse;
import com.pm.course.backend.dto.response.AdminStudentResponse;
import com.pm.course.backend.dto.response.AdminUserResponse;
import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.exception.ResourceNotFoundException;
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
import com.pm.course.backend.service.impl.AdminServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminServiceTest {

	@Mock
	private UserRepository userRepository;
	@Mock
	private StudentProfileRepository studentProfileRepository;
	@Mock
	private SduConnectionRepository sduConnectionRepository;
	@Mock
	private SduSyncDatasetRepository sduSyncDatasetRepository;
	@Mock
	private RiskThresholdRepository riskThresholdRepository;
	@Mock
	private PasswordEncoder passwordEncoder;
	@Mock
	private SduSyncService sduSyncService;

	@Spy
	private AdminMapper adminMapper = new AdminMapper();

	@InjectMocks
	private AdminServiceImpl adminService;

	private User admin;
	private User advisor;
	private User student;
	private StudentProfile profile;

	@BeforeEach
	void setUp() {
		admin = user("admin", UserRole.ADMIN);
		advisor = user("advisor", UserRole.ADVISOR);
		student = user("200000001", UserRole.STUDENT);
		student.setSduStudentId("200000001");
		profile = StudentProfile.builder()
				.userId(student.getId())
				.user(student)
				.cumulativeGpa(new BigDecimal("3.10"))
				.currentRiskScore(new BigDecimal("20.00"))
				.riskLevel(RiskLevel.LOW)
				.build();
	}

	private static User user(String username, UserRole role) {
		return User.builder()
				.id(UUID.randomUUID())
				.username(username)
				.email(username + "@univ.edu")
				.fullName(username.toUpperCase())
				.role(role)
				.isActive(true)
				.createdAt(Instant.now())
				.build();
	}

	@Test
	void updateUser_changesNameAndNormalizedEmail() {
		when(userRepository.findById(advisor.getId())).thenReturn(java.util.Optional.of(advisor));
		when(userRepository.existsByEmailAndIdNot("new.advisor@sdu.edu.kz", advisor.getId())).thenReturn(false);
		when(userRepository.save(advisor)).thenReturn(advisor);

		var updated = adminService.updateUser(advisor.getId(),
				new com.pm.course.backend.dto.request.AdminUpdateUserRequest("  Aliya Advisor ", " New.Advisor@SDU.edu.kz "));

		assertThat(updated.fullName()).isEqualTo("Aliya Advisor");
		assertThat(updated.email()).isEqualTo("new.advisor@sdu.edu.kz");
	}

	@Test
	void updateUser_refusesATakenEmailAndStudents() {
		when(userRepository.findById(advisor.getId())).thenReturn(java.util.Optional.of(advisor));
		when(userRepository.existsByEmailAndIdNot("admin@univ.edu", advisor.getId())).thenReturn(true);
		when(userRepository.findById(student.getId())).thenReturn(java.util.Optional.of(student));
		var request = new com.pm.course.backend.dto.request.AdminUpdateUserRequest("Name", "admin@univ.edu");

		assertThatThrownBy(() -> adminService.updateUser(advisor.getId(), request)).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> adminService.updateUser(student.getId(), request)).isInstanceOf(IllegalArgumentException.class);
		verify(userRepository, never()).save(any());
	}

	@Test
	void getOverviewStats_returnsSduAndRiskAggregates() {
		when(userRepository.countByRole(UserRole.STUDENT)).thenReturn(10L);
		when(userRepository.countByRole(UserRole.ADVISOR)).thenReturn(2L);
		when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(1L);
		when(userRepository.countByIsActiveTrue()).thenReturn(12L);
		when(userRepository.count()).thenReturn(13L);
		when(sduConnectionRepository.countByStatus(SduConnectionStatus.CONNECTED)).thenReturn(7L);
		when(sduConnectionRepository.countByStatus(SduConnectionStatus.EXPIRED)).thenReturn(2L);
		when(sduConnectionRepository.countByStatus(SduConnectionStatus.RECONNECT_REQUIRED)).thenReturn(1L);
		when(sduConnectionRepository.countByLastSyncStatus(SyncStatus.FAILED)).thenReturn(1L);
		when(studentProfileRepository.countByAdvisorIsNull()).thenReturn(4L);
		when(studentProfileRepository.countByRiskLevel(RiskLevel.HIGH)).thenReturn(2L);
		when(studentProfileRepository.countByRiskLevel(RiskLevel.MEDIUM)).thenReturn(3L);

		AdminOverviewStatsResponse stats = adminService.getOverviewStats();

		assertThat(stats.studentCount()).isEqualTo(10L);
		assertThat(stats.sduConnectedCount()).isEqualTo(7L);
		assertThat(stats.sduReconnectNeededCount()).isEqualTo(3L);
		assertThat(stats.syncFailedCount()).isEqualTo(1L);
		assertThat(stats.unassignedStudentsCount()).isEqualTo(4L);
		assertThat(stats.highRiskStudentsCount()).isEqualTo(2L);
	}

	@Test
	void createUser_staffAccount_success() {
		AdminCreateUserRequest request = AdminCreateUserRequest.builder()
				.username("advisor2")
				.email("Advisor2@Univ.edu")
				.password("secret123")
				.fullName("New Advisor")
				.role(UserRole.ADVISOR)
				.build();

		when(userRepository.existsByUsername("advisor2")).thenReturn(false);
		when(userRepository.existsByEmail("Advisor2@Univ.edu")).thenReturn(false);
		when(passwordEncoder.encode("secret123")).thenReturn("encoded");
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

		AdminUserResponse created = adminService.createUser(request);

		assertThat(created.username()).isEqualTo("advisor2");
		assertThat(created.email()).isEqualTo("advisor2@univ.edu");
		assertThat(created.role()).isEqualTo(UserRole.ADVISOR);
	}

	@Test
	void createUser_student_isRejected() {
		AdminCreateUserRequest request = AdminCreateUserRequest.builder()
				.username("student")
				.email("s@univ.edu")
				.password("secret123")
				.fullName("Student")
				.role(UserRole.STUDENT)
				.build();

		assertThatThrownBy(() -> adminService.createUser(request))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("sign in with SDU");
		verify(userRepository, never()).save(any());
	}

	@Test
	void createUser_duplicateUsername_throwsIllegalState() {
		AdminCreateUserRequest request = AdminCreateUserRequest.builder()
				.username("admin")
				.email("other@univ.edu")
				.password("secret123")
				.fullName("Admin Duplicate")
				.role(UserRole.ADMIN)
				.build();

		when(userRepository.existsByUsername("admin")).thenReturn(true);

		assertThatThrownBy(() -> adminService.createUser(request))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("Username already taken");
	}

	@Test
	void toggleUserStatus_success() {
		when(userRepository.findById(student.getId())).thenReturn(Optional.of(student));
		when(userRepository.save(student)).thenReturn(student);

		AdminUserResponse res = adminService.toggleUserStatus(student.getId());

		assertThat(res.isActive()).isFalse();
	}

	@Test
	void resetPassword_staffAccount_returnsNewPasswordOnce() {
		when(userRepository.findById(advisor.getId())).thenReturn(Optional.of(advisor));
		when(passwordEncoder.encode(any())).thenReturn("hashed");

		AdminPasswordResetResponse reset = adminService.resetPassword(advisor.getId());

		assertThat(reset.username()).isEqualTo("advisor");
		assertThat(reset.password()).hasSize(16);
		assertThat(advisor.getPassword()).isEqualTo("hashed");
		verify(userRepository).save(advisor);
	}

	@Test
	void resetPassword_student_isRejected() {
		when(userRepository.findById(student.getId())).thenReturn(Optional.of(student));

		assertThatThrownBy(() -> adminService.resetPassword(student.getId()))
				.isInstanceOf(IllegalArgumentException.class);
		verify(userRepository, never()).save(any());
	}

	@Test
	void getStudents_includesSduConnectionState() {
		SduConnection connection = SduConnection.builder()
				.userId(student.getId())
				.status(SduConnectionStatus.CONNECTED)
				.lastSyncStatus(SyncStatus.PARTIAL)
				.lastSyncFailed("grades,transcript")
				.connectedAt(Instant.now())
				.build();
		when(studentProfileRepository.findAll(any(org.springframework.data.jpa.domain.Specification.class),
				any(org.springframework.data.domain.Pageable.class)))
				.thenReturn(new org.springframework.data.domain.PageImpl<>(List.of(profile)));
		when(sduConnectionRepository.findAllById(List.of(student.getId()))).thenReturn(List.of(connection));
		when(sduSyncService.isSyncing(student.getId())).thenReturn(true);

		List<AdminStudentResponse> students = adminService.getStudents(
				new com.pm.course.backend.dto.request.AdminStudentFilter(null, null, null, null, false, false, false, "risk", 0, 20)).getContent();

		assertThat(students).hasSize(1);
		assertThat(students.getFirst().sduStudentId()).isEqualTo("200000001");
		assertThat(students.getFirst().sduStatus()).isEqualTo(SduConnectionStatus.CONNECTED);
		assertThat(students.getFirst().syncing()).isTrue();
		assertThat(students.getFirst().failedDatasets()).containsExactly("grades", "transcript");
	}

	@Test
	void getStudentSdu_unknownStudent_throwsNotFound() {
		when(studentProfileRepository.existsById(student.getId())).thenReturn(false);

		assertThatThrownBy(() -> adminService.getStudentSdu(student.getId()))
				.isInstanceOf(ResourceNotFoundException.class);
		verifyNoInteractions(sduSyncService);
	}

	@Test
	void assignAdvisor_setsAdvisor() {
		when(studentProfileRepository.findByUserId(student.getId())).thenReturn(Optional.of(profile));
		when(userRepository.findById(advisor.getId())).thenReturn(Optional.of(advisor));
		when(studentProfileRepository.save(profile)).thenReturn(profile);
		when(sduConnectionRepository.findById(student.getId())).thenReturn(Optional.empty());

		AdminStudentResponse res = adminService.assignAdvisor(student.getId(), new AdminAssignAdvisorRequest(advisor.getId()));

		assertThat(res.advisorId()).isEqualTo(advisor.getId());
		assertThat(profile.getAdvisor()).isEqualTo(advisor);
	}

	@Test
	void assignAdvisor_nonAdvisor_isRejected() {
		when(studentProfileRepository.findByUserId(student.getId())).thenReturn(Optional.of(profile));
		when(userRepository.findById(admin.getId())).thenReturn(Optional.of(admin));

		assertThatThrownBy(() -> adminService.assignAdvisor(student.getId(), new AdminAssignAdvisorRequest(admin.getId())))
				.isInstanceOf(IllegalArgumentException.class);
		verify(studentProfileRepository, never()).save(any());
	}

	@Test
	void requestStudentSync_connected_startsFullSync() {
		SduConnection connection = SduConnection.builder()
				.userId(student.getId())
				.accessTokenEnc("enc")
				.status(SduConnectionStatus.CONNECTED)
				.expiresAt(Instant.now().plusSeconds(3600))
				.connectedAt(Instant.now())
				.build();
		when(sduConnectionRepository.findById(student.getId())).thenReturn(Optional.of(connection));

		adminService.requestStudentSync(student.getId());

		verify(sduSyncService).syncAsync(student.getId(), SyncMode.FULL);
	}

	@Test
	void requestStudentSync_expired_isRejected() {
		SduConnection connection = SduConnection.builder()
				.userId(student.getId())
				.status(SduConnectionStatus.EXPIRED)
				.connectedAt(Instant.now())
				.build();
		when(sduConnectionRepository.findById(student.getId())).thenReturn(Optional.of(connection));

		assertThatThrownBy(() -> adminService.requestStudentSync(student.getId()))
				.isInstanceOf(SduConnectionException.class);
		verifyNoInteractions(sduSyncService);
	}

	@Test
	void updateRiskConfig_weightsNotSummingTo100_throws() {
		AdminRiskConfigRequest request = riskRequest(new BigDecimal("50"), new BigDecimal("40"), new BigDecimal("20"));

		assertThatThrownBy(() -> adminService.updateRiskConfig(request, "admin"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Weights must sum to 100%");
	}

	@Test
	void updateRiskConfig_success_savesFourEntries() {
		AdminRiskConfigRequest request = riskRequest(new BigDecimal("40"), new BigDecimal("40"), new BigDecimal("20"));

		when(userRepository.findByUsername("admin")).thenReturn(Optional.of(admin));
		when(riskThresholdRepository.findByMetricKey(any())).thenReturn(Optional.empty());
		when(riskThresholdRepository.findAll()).thenReturn(List.of());

		adminService.updateRiskConfig(request, "admin");

		verify(riskThresholdRepository, times(4)).save(any(RiskThreshold.class));
	}

	private static AdminRiskConfigRequest riskRequest(BigDecimal absence, BigDecimal grade, BigDecimal gpa) {
		return AdminRiskConfigRequest.builder()
				.absenceWeight(absence)
				.gradeWeight(grade)
				.gpaWeight(gpa)
				.mediumThreshold(new BigDecimal("30"))
				.highThreshold(new BigDecimal("60"))
				.absenceWarn(new BigDecimal("15"))
				.absenceCrit(new BigDecimal("25"))
				.gradeWarn(new BigDecimal("70"))
				.gradeCrit(new BigDecimal("50"))
				.gpaWarn(new BigDecimal("2.5"))
				.gpaCrit(new BigDecimal("2.0"))
				.build();
	}

}
