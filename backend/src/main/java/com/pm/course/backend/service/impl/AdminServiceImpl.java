package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.*;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.mapper.AdminMapper;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.AdminService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminServiceImpl implements AdminService {

	private final UserRepository userRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final CourseRepository courseRepository;
	private final CourseOfferingRepository courseOfferingRepository;
	private final EnrollmentRepository enrollmentRepository;
	private final RiskThresholdRepository riskThresholdRepository;
	private final PasswordEncoder passwordEncoder;
	private final AdminMapper adminMapper;

	@Override
	@Transactional(readOnly = true)
	public AdminOverviewStatsResponse getOverviewStats() {
		long studentCount = userRepository.countByRole(UserRole.STUDENT);
		long teacherCount = userRepository.countByRole(UserRole.TEACHER);
		long advisorCount = userRepository.countByRole(UserRole.ADVISOR);
		long adminCount = userRepository.countByRole(UserRole.ADMIN);
		long activeAccountsCount = userRepository.countByIsActiveTrue();
		long totalAccountsCount = userRepository.count();

		long coursesCount = courseRepository.count();
		long offeringsCount = courseOfferingRepository.count();
		long enrollmentsCount = enrollmentRepository.count();

		long highRiskStudentsCount = studentProfileRepository.countByRiskLevel(RiskLevel.HIGH);
		long mediumRiskStudentsCount = studentProfileRepository.countByRiskLevel(RiskLevel.MEDIUM);

		String termName = "Fall 2025";
		List<CourseOffering> offerings = courseOfferingRepository.findAllByOrderByCreatedAtDesc();
		if (!offerings.isEmpty()) {
			termName = offerings.getFirst().getTermName();
		}

		return AdminOverviewStatsResponse.builder()
				.studentCount(studentCount)
				.teacherCount(teacherCount)
				.advisorCount(advisorCount)
				.adminCount(adminCount)
				.activeAccountsCount(activeAccountsCount)
				.totalAccountsCount(totalAccountsCount)
				.coursesCount(coursesCount)
				.offeringsCount(offeringsCount)
				.enrollmentsCount(enrollmentsCount)
				.highRiskStudentsCount(highRiskStudentsCount)
				.mediumRiskStudentsCount(mediumRiskStudentsCount)
				.termName(termName)
				.build();
	}

	@Override
	@Transactional(readOnly = true)
	public List<AdminUserResponse> getUsers(UserRole role) {
		List<User> users;
		if (role != null) {
			users = userRepository.findByRoleOrderByCreatedAtDesc(role);
		} else {
			users = userRepository.findAllByOrderByCreatedAtDesc();
		}
		return users.stream().map(adminMapper::toUserResponse).toList();
	}

	@Override
	@Transactional
	public AdminUserResponse createUser(AdminCreateUserRequest request) {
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

		if (request.role() == UserRole.STUDENT) {
			User advisor = null;
			if (request.advisorId() != null) {
				advisor = userRepository.findById(request.advisorId()).orElse(null);
			}

			String faculty = request.faculty() != null && !request.faculty().isBlank() ? request.faculty().trim() : "General Studies";
			String program = request.program() != null && !request.program().isBlank() ? request.program().trim() : "Undergraduate";
			int studyYear = request.studyYear() != null && request.studyYear() > 0 ? request.studyYear() : 1;

			StudentProfile profile = StudentProfile.builder()
					.user(savedUser)
					.faculty(faculty)
					.program(program)
					.studyYear(studyYear)
					.cumulativeGpa(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
					.totalCredits(0)
					.currentRiskScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
					.riskLevel(RiskLevel.LOW)
					.advisor(advisor)
					.build();

			studentProfileRepository.save(profile);
		}

		log.info("Created user '{}' with role {}", savedUser.getUsername(), savedUser.getRole());
		return adminMapper.toUserResponse(savedUser);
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
	@Transactional(readOnly = true)
	public List<AdminCourseResponse> getCourses() {
		return courseRepository.findAllByOrderByCodeAsc().stream()
				.map(adminMapper::toCourseResponse)
				.toList();
	}

	@Override
	@Transactional
	public AdminCourseResponse createCourse(AdminCreateCourseRequest request) {
		String trimmedCode = request.code().trim().toUpperCase();
		if (courseRepository.existsByCode(trimmedCode)) {
			throw new IllegalStateException("Course code already exists: " + trimmedCode);
		}

		Course course = Course.builder()
				.code(trimmedCode)
				.name(request.name().trim())
				.description(request.description() != null ? request.description().trim() : null)
				.credits(request.credits())
				.build();

		Course saved = courseRepository.save(course);
		log.info("Created course '{}' with credits {}", saved.getCode(), saved.getCredits());
		return adminMapper.toCourseResponse(saved);
	}

	@Override
	@Transactional
	public void deleteCourse(UUID courseId) {
		Course course = courseRepository.findById(courseId)
				.orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + courseId));

		if (courseOfferingRepository.existsByCourseId(courseId)) {
			throw new IllegalStateException("Cannot delete course that has active offerings: " + course.getCode());
		}

		courseRepository.delete(course);
		log.info("Deleted course '{}'", course.getCode());
	}

	@Override
	@Transactional(readOnly = true)
	public List<AdminOfferingResponse> getOfferings() {
		List<CourseOffering> offerings = courseOfferingRepository.findAllByOrderByCreatedAtDesc();
		return offerings.stream().map(o -> {
			long count = enrollmentRepository.countByOfferingId(o.getId());
			return adminMapper.toOfferingResponse(o, count);
		}).toList();
	}

	@Override
	@Transactional
	public AdminOfferingResponse createOffering(AdminCreateOfferingRequest request) {
		Course course = courseRepository.findById(request.courseId())
				.orElseThrow(() -> new ResourceNotFoundException("Course not found with id: " + request.courseId()));

		User teacher = userRepository.findById(request.teacherId())
				.orElseThrow(() -> new ResourceNotFoundException("Teacher not found with id: " + request.teacherId()));

		if (teacher.getRole() != UserRole.TEACHER && teacher.getRole() != UserRole.ADMIN) {
			throw new IllegalArgumentException("Selected user is not a teacher: " + teacher.getUsername());
		}

		String term = request.termName().trim();
		String section = request.section().trim().toUpperCase();

		if (courseOfferingRepository.existsByCourseIdAndSectionAndTermName(course.getId(), section, term)) {
			throw new IllegalStateException("Offering for course '" + course.getCode() + "', section '" + section + "', term '" + term + "' already exists");
		}

		CourseOffering offering = CourseOffering.builder()
				.course(course)
				.teacher(teacher)
				.termName(term)
				.section(section)
				.build();

		CourseOffering saved = courseOfferingRepository.save(offering);
		log.info("Created offering for course '{}' section '{}' teacher '{}'", course.getCode(), section, teacher.getUsername());
		return adminMapper.toOfferingResponse(saved, 0);
	}

	@Override
	@Transactional
	public void enrollStudent(UUID offeringId, AdminEnrollStudentRequest request) {
		CourseOffering offering = courseOfferingRepository.findById(offeringId)
				.orElseThrow(() -> new ResourceNotFoundException("Offering not found with id: " + offeringId));

		User student = userRepository.findById(request.studentId())
				.orElseThrow(() -> new ResourceNotFoundException("Student not found with id: " + request.studentId()));

		if (student.getRole() != UserRole.STUDENT) {
			throw new IllegalArgumentException("User is not a student: " + student.getUsername());
		}

		if (enrollmentRepository.findByOfferingIdAndStudentId(offeringId, student.getId()).isPresent()) {
			throw new IllegalStateException("Student '" + student.getUsername() + "' is already enrolled in this offering");
		}

		Enrollment enrollment = Enrollment.builder()
				.student(student)
				.offering(offering)
				.currentScore(new BigDecimal("100.00"))
				.projectedFinalScore(new BigDecimal("100.00"))
				.absenceRate(new BigDecimal("0.00"))
				.riskIndicator(RiskLevel.LOW)
				.build();

		enrollmentRepository.save(enrollment);
		log.info("Enrolled student '{}' in offering '{}'", student.getUsername(), offering.getId());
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
		BigDecimal totalWeight = request.attendanceWeight().add(request.scoreWeight()).add(request.missedWeight());
		if (totalWeight.compareTo(new BigDecimal("100.00")) != 0 && totalWeight.compareTo(new BigDecimal("100")) != 0) {
			throw new IllegalArgumentException("Weights must sum to 100% (currently: " + totalWeight + "%)");
		}

		User admin = userRepository.findByUsername(adminUsername)
				.orElseThrow(() -> new ResourceNotFoundException("Admin not found: " + adminUsername));

		saveOrUpdateThreshold("ATTENDANCE", request.attendanceWeight(), request.attendanceWarn(), request.attendanceCrit(), admin);
		saveOrUpdateThreshold("CURRENT_SCORE", request.scoreWeight(), request.scoreWarn(), request.scoreCrit(), admin);
		saveOrUpdateThreshold("MISSED_ASSIGNMENTS", request.missedWeight(), new BigDecimal("1.00"), new BigDecimal("3.00"), admin);
		saveOrUpdateThreshold("THRESHOLDS", BigDecimal.ZERO, request.mediumThreshold(), request.highThreshold(), admin);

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
