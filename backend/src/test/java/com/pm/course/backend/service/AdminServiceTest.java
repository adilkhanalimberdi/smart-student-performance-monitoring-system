package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.*;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.mapper.AdminMapper;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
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
import java.util.Collections;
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
	private CourseRepository courseRepository;
	@Mock
	private CourseOfferingRepository courseOfferingRepository;
	@Mock
	private EnrollmentRepository enrollmentRepository;
	@Mock
	private RiskThresholdRepository riskThresholdRepository;
	@Mock
	private PasswordEncoder passwordEncoder;

	@Spy
	private AdminMapper adminMapper = new AdminMapper();

	@InjectMocks
	private AdminServiceImpl adminService;

	private User admin;
	private User teacher;
	private User student;
	private Course course;
	private CourseOffering offering;

	@BeforeEach
	void setUp() {
		admin = User.builder()
				.id(UUID.randomUUID())
				.username("admin")
				.email("admin@univ.edu")
				.fullName("System Admin")
				.role(UserRole.ADMIN)
				.isActive(true)
				.createdAt(Instant.now())
				.build();

		teacher = User.builder()
				.id(UUID.randomUUID())
				.username("teacher1")
				.email("teacher1@univ.edu")
				.fullName("Dr. Smith")
				.role(UserRole.TEACHER)
				.isActive(true)
				.createdAt(Instant.now())
				.build();

		student = User.builder()
				.id(UUID.randomUUID())
				.username("student1")
				.email("student1@univ.edu")
				.fullName("Alice Student")
				.role(UserRole.STUDENT)
				.isActive(true)
				.createdAt(Instant.now())
				.build();

		course = Course.builder()
				.id(UUID.randomUUID())
				.code("CS 101")
				.name("Intro to CS")
				.credits(3)
				.createdAt(Instant.now())
				.build();

		offering = CourseOffering.builder()
				.id(UUID.randomUUID())
				.course(course)
				.teacher(teacher)
				.termName("Fall 2025")
				.section("A")
				.createdAt(Instant.now())
				.build();
	}

	@Test
	void getOverviewStats_returnsCorrectAggregates() {
		when(userRepository.countByRole(UserRole.STUDENT)).thenReturn(10L);
		when(userRepository.countByRole(UserRole.TEACHER)).thenReturn(3L);
		when(userRepository.countByRole(UserRole.ADVISOR)).thenReturn(2L);
		when(userRepository.countByRole(UserRole.ADMIN)).thenReturn(1L);
		when(userRepository.countByIsActiveTrue()).thenReturn(15L);
		when(userRepository.count()).thenReturn(16L);

		when(courseRepository.count()).thenReturn(5L);
		when(courseOfferingRepository.count()).thenReturn(4L);
		when(enrollmentRepository.count()).thenReturn(20L);

		when(studentProfileRepository.countByRiskLevel(RiskLevel.HIGH)).thenReturn(2L);
		when(studentProfileRepository.countByRiskLevel(RiskLevel.MEDIUM)).thenReturn(3L);
		when(courseOfferingRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(offering));

		AdminOverviewStatsResponse stats = adminService.getOverviewStats();

		assertThat(stats.studentCount()).isEqualTo(10L);
		assertThat(stats.teacherCount()).isEqualTo(3L);
		assertThat(stats.advisorCount()).isEqualTo(2L);
		assertThat(stats.adminCount()).isEqualTo(1L);
		assertThat(stats.activeAccountsCount()).isEqualTo(15L);
		assertThat(stats.coursesCount()).isEqualTo(5L);
		assertThat(stats.offeringsCount()).isEqualTo(4L);
		assertThat(stats.highRiskStudentsCount()).isEqualTo(2L);
		assertThat(stats.termName()).isEqualTo("Fall 2025");
	}

	@Test
	void getUsers_allAndByRole() {
		when(userRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(admin, teacher, student));
		when(userRepository.findByRoleOrderByCreatedAtDesc(UserRole.STUDENT)).thenReturn(List.of(student));

		List<AdminUserResponse> allUsers = adminService.getUsers(null);
		assertThat(allUsers).hasSize(3);

		List<AdminUserResponse> studentsOnly = adminService.getUsers(UserRole.STUDENT);
		assertThat(studentsOnly).hasSize(1);
		assertThat(studentsOnly.get(0).username()).isEqualTo("student1");
	}

	@Test
	void createUser_successStudent_createsProfile() {
		AdminCreateUserRequest request = AdminCreateUserRequest.builder()
				.username("newstudent")
				.email("new@univ.edu")
				.password("secret123")
				.fullName("New Student")
				.role(UserRole.STUDENT)
				.faculty("Engineering")
				.program("Computer Science")
				.studyYear(2)
				.build();

		when(userRepository.existsByUsername("newstudent")).thenReturn(false);
		when(userRepository.existsByEmail("new@univ.edu")).thenReturn(false);
		when(passwordEncoder.encode("secret123")).thenReturn("encodedPassword");
		when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
			User u = invocation.getArgument(0);
			u.setId(UUID.randomUUID());
			u.setCreatedAt(Instant.now());
			return u;
		});

		AdminUserResponse created = adminService.createUser(request);

		assertThat(created.username()).isEqualTo("newstudent");
		assertThat(created.role()).isEqualTo(UserRole.STUDENT);
		verify(studentProfileRepository, times(1)).save(any(StudentProfile.class));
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
		UUID userId = student.getId();
		student.setActive(true);
		when(userRepository.findById(userId)).thenReturn(Optional.of(student));
		when(userRepository.save(student)).thenReturn(student);

		AdminUserResponse res = adminService.toggleUserStatus(userId);
		assertThat(res.isActive()).isFalse();
	}

	@Test
	void createCourse_success() {
		AdminCreateCourseRequest req = AdminCreateCourseRequest.builder()
				.code("MATH 101")
				.name("Calculus I")
				.description("Differential Calculus")
				.credits(4)
				.build();

		when(courseRepository.existsByCode("MATH 101")).thenReturn(false);
		when(courseRepository.save(any(Course.class))).thenAnswer(inv -> {
			Course c = inv.getArgument(0);
			c.setId(UUID.randomUUID());
			return c;
		});

		AdminCourseResponse res = adminService.createCourse(req);
		assertThat(res.code()).isEqualTo("MATH 101");
		assertThat(res.credits()).isEqualTo(4);
	}

	@Test
	void createCourse_duplicateCode_throwsIllegalState() {
		AdminCreateCourseRequest req = AdminCreateCourseRequest.builder()
				.code("CS 101")
				.name("Duplicate CS")
				.credits(3)
				.build();

		when(courseRepository.existsByCode("CS 101")).thenReturn(true);

		assertThatThrownBy(() -> adminService.createCourse(req))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("Course code already exists");
	}

	@Test
	void deleteCourse_withOfferings_throwsIllegalState() {
		UUID courseId = course.getId();
		when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
		when(courseOfferingRepository.existsByCourseId(courseId)).thenReturn(true);

		assertThatThrownBy(() -> adminService.deleteCourse(courseId))
				.isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("Cannot delete course that has active offerings");
	}

	@Test
	void createOffering_success() {
		AdminCreateOfferingRequest req = AdminCreateOfferingRequest.builder()
				.courseId(course.getId())
				.teacherId(teacher.getId())
				.termName("Spring 2026")
				.section("B")
				.build();

		when(courseRepository.findById(course.getId())).thenReturn(Optional.of(course));
		when(userRepository.findById(teacher.getId())).thenReturn(Optional.of(teacher));
		when(courseOfferingRepository.existsByCourseIdAndSectionAndTermName(course.getId(), "B", "Spring 2026")).thenReturn(false);
		when(courseOfferingRepository.save(any(CourseOffering.class))).thenAnswer(inv -> {
			CourseOffering o = inv.getArgument(0);
			o.setId(UUID.randomUUID());
			return o;
		});

		AdminOfferingResponse res = adminService.createOffering(req);
		assertThat(res.courseCode()).isEqualTo("CS 101");
		assertThat(res.teacherUsername()).isEqualTo("teacher1");
		assertThat(res.termName()).isEqualTo("Spring 2026");
		assertThat(res.section()).isEqualTo("B");
	}

	@Test
	void enrollStudent_success() {
		UUID offeringId = offering.getId();
		AdminEnrollStudentRequest req = new AdminEnrollStudentRequest(student.getId());

		when(courseOfferingRepository.findById(offeringId)).thenReturn(Optional.of(offering));
		when(userRepository.findById(student.getId())).thenReturn(Optional.of(student));
		when(enrollmentRepository.findByOfferingIdAndStudentId(offeringId, student.getId())).thenReturn(Optional.empty());

		adminService.enrollStudent(offeringId, req);

		verify(enrollmentRepository, times(1)).save(any(Enrollment.class));
	}

	@Test
	void updateRiskConfig_success() {
		AdminRiskConfigRequest req = AdminRiskConfigRequest.builder()
				.attendanceWeight(new BigDecimal("35.00"))
				.scoreWeight(new BigDecimal("45.00"))
				.missedWeight(new BigDecimal("20.00"))
				.mediumThreshold(new BigDecimal("35.00"))
				.highThreshold(new BigDecimal("65.00"))
				.attendanceWarn(new BigDecimal("70.00"))
				.attendanceCrit(new BigDecimal("60.00"))
				.scoreWarn(new BigDecimal("60.00"))
				.scoreCrit(new BigDecimal("50.00"))
				.build();

		when(userRepository.findByUsername("admin")).thenReturn(Optional.of(admin));
		when(riskThresholdRepository.findByMetricKey(anyString())).thenReturn(Optional.empty());
		when(riskThresholdRepository.findAll()).thenReturn(Collections.emptyList());

		AdminRiskConfigResponse res = adminService.updateRiskConfig(req, "admin");

		assertThat(res).isNotNull();
		verify(riskThresholdRepository, times(4)).save(any(RiskThreshold.class));
	}

	@Test
	void updateRiskConfig_invalidSum_throwsIllegalArgument() {
		AdminRiskConfigRequest req = AdminRiskConfigRequest.builder()
				.attendanceWeight(new BigDecimal("40.00"))
				.scoreWeight(new BigDecimal("40.00"))
				.missedWeight(new BigDecimal("10.00")) // sum = 90
				.mediumThreshold(new BigDecimal("30.00"))
				.highThreshold(new BigDecimal("60.00"))
				.attendanceWarn(new BigDecimal("75.00"))
				.attendanceCrit(new BigDecimal("65.00"))
				.scoreWarn(new BigDecimal("65.00"))
				.scoreCrit(new BigDecimal("55.00"))
				.build();

		assertThatThrownBy(() -> adminService.updateRiskConfig(req, "admin"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Weights must sum to 100%");
	}

}
