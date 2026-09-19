package com.pm.course.backend.service.impl;

import com.pm.course.backend.dto.request.CreateAssignmentRequest;
import com.pm.course.backend.dto.request.MarkAttendanceRequest;
import com.pm.course.backend.dto.request.SubmitGradesRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.mapper.TeacherMapper;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.TeacherService;
import com.pm.course.backend.util.AcademicMetricsUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class TeacherServiceImpl implements TeacherService {

	private final CourseOfferingRepository courseOfferingRepository;
	private final EnrollmentRepository enrollmentRepository;
	private final AssignmentRepository assignmentRepository;
	private final AssignmentGradeRepository assignmentGradeRepository;
	private final ClassSessionRepository classSessionRepository;
	private final AttendanceRecordRepository attendanceRecordRepository;
	private final UserRepository userRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final TeacherMapper teacherMapper;

	@Override
	@Transactional(readOnly = true)
	public List<TeacherOfferingSummaryResponse> getTeacherOfferings(String teacherUsername) {
		List<CourseOffering> offerings = courseOfferingRepository.findByTeacherUsername(teacherUsername);
		return offerings.stream()
				.map(off -> teacherMapper.toOfferingSummaryResponse(off, enrollmentRepository.findByOfferingId(off.getId())))
				.collect(Collectors.toList());
	}

	@Override
	@Transactional(readOnly = true)
	public TeacherOfferingDetailResponse getOfferingDetail(UUID offeringId, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);

		List<Enrollment> enrollments = enrollmentRepository.findByOfferingId(offering.getId());
		List<Assignment> assignments = assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId());
		List<ClassSession> sessions = classSessionRepository.findByOfferingIdOrderBySessionDateDesc(offering.getId());

		Map<UUID, List<AttendanceRecord>> sessionRecordsMap = new HashMap<>();
		for (ClassSession s : sessions) {
			sessionRecordsMap.put(s.getId(), attendanceRecordRepository.findBySessionId(s.getId()));
		}

		return teacherMapper.toOfferingDetailResponse(offering, enrollments, assignments, sessions, sessionRecordsMap);
	}

	@Override
	@Transactional
	public TeacherAssignmentResponse createAssignment(UUID offeringId, CreateAssignmentRequest request, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);

		Assignment assignment = Assignment.builder()
				.offering(offering)
				.title(request.title().trim())
				.type(request.type())
				.weight(request.weight())
				.maxScore(request.maxScore())
				.dueDate(request.dueDate())
				.build();

		Assignment saved = assignmentRepository.save(assignment);
		log.info("Created assignment '{}' for offering {}", saved.getTitle(), offeringId);

		return teacherMapper.toAssignmentResponse(saved);
	}

	@Override
	@Transactional(readOnly = true)
	public TeacherGradebookResponse getGradebook(UUID offeringId, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);
		List<Assignment> assignments = assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId());
		List<Enrollment> enrollments = enrollmentRepository.findByOfferingId(offering.getId());
		List<AssignmentGrade> allGrades = assignmentGradeRepository.findByEnrollmentOfferingId(offering.getId());

		Map<UUID, Map<UUID, BigDecimal>> enrollmentGrades = new HashMap<>();
		for (AssignmentGrade grade : allGrades) {
			enrollmentGrades
					.computeIfAbsent(grade.getEnrollment().getId(), k -> new HashMap<>())
					.put(grade.getAssignment().getId(), grade.getScore());
		}

		return teacherMapper.toGradebookResponse(offering, assignments, enrollments, enrollmentGrades);
	}

	@Override
	@Transactional
	public void submitGrades(UUID offeringId, SubmitGradesRequest request, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);
		User teacher = userRepository.findByUsername(teacherUsername)
				.orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + teacherUsername));

		Set<UUID> affectedEnrollmentIds = new HashSet<>();

		for (SubmitGradesRequest.GradeEntry entry : request.grades()) {
			Enrollment enrollment = enrollmentRepository.findById(entry.enrollmentId())
					.orElseThrow(() -> new ResourceNotFoundException("Enrollment not found: " + entry.enrollmentId()));

			if (!enrollment.getOffering().getId().equals(offering.getId())) {
				throw new IllegalArgumentException("Enrollment " + entry.enrollmentId() + " does not belong to offering " + offeringId);
			}

			Assignment assignment = assignmentRepository.findById(entry.assignmentId())
					.orElseThrow(() -> new ResourceNotFoundException("Assignment not found: " + entry.assignmentId()));

			if (!assignment.getOffering().getId().equals(offering.getId())) {
				throw new IllegalArgumentException("Assignment " + entry.assignmentId() + " does not belong to offering " + offeringId);
			}

			AssignmentGrade grade = assignmentGradeRepository.findByAssignmentIdAndEnrollmentId(assignment.getId(), enrollment.getId())
					.orElseGet(() -> AssignmentGrade.builder()
							.assignment(assignment)
							.enrollment(enrollment)
							.build());

			grade.setScore(entry.score());
			grade.setGradedBy(teacher);
			grade.setGradedAt(Instant.now());
			assignmentGradeRepository.save(grade);

			affectedEnrollmentIds.add(enrollment.getId());
		}

		for (UUID enrollmentId : affectedEnrollmentIds) {
			recalculateEnrollmentMetrics(enrollmentId);
		}
		log.info("Grades updated for offering {} by teacher {}", offeringId, teacherUsername);
	}

	@Override
	@Transactional
	public void markAttendance(UUID offeringId, MarkAttendanceRequest request, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);
		User teacher = userRepository.findByUsername(teacherUsername)
				.orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + teacherUsername));

		ClassSession session = classSessionRepository.findByOfferingIdAndSessionDate(offering.getId(), request.sessionDate())
				.orElseGet(() -> ClassSession.builder()
						.offering(offering)
						.sessionDate(request.sessionDate())
						.build());

		if (request.topic() != null && !request.topic().isBlank()) {
			session.setTopic(request.topic().trim());
		}
		final ClassSession savedSession = classSessionRepository.save(session);

		Set<UUID> affectedEnrollmentIds = new HashSet<>();
		Instant now = Instant.now();

		for (MarkAttendanceRequest.AttendanceEntry entry : request.records()) {
			Enrollment enrollment = enrollmentRepository.findById(entry.enrollmentId())
					.orElseThrow(() -> new ResourceNotFoundException("Enrollment not found: " + entry.enrollmentId()));

			if (!enrollment.getOffering().getId().equals(offering.getId())) {
				continue;
			}

			AttendanceRecord record = attendanceRecordRepository.findBySessionIdAndEnrollmentId(savedSession.getId(), enrollment.getId())
					.orElseGet(() -> AttendanceRecord.builder()
							.session(savedSession)
							.enrollment(enrollment)
							.build());

			record.setStatus(entry.status());
			record.setMarkedBy(teacher);
			record.setMarkedAt(now);
			attendanceRecordRepository.save(record);

			affectedEnrollmentIds.add(enrollment.getId());
		}

		for (UUID enrollmentId : affectedEnrollmentIds) {
			recalculateEnrollmentMetrics(enrollmentId);
		}
		log.info("Attendance marked for offering {} on {} by teacher {}", offeringId, request.sessionDate(), teacherUsername);
	}

	@Override
	@Transactional(readOnly = true)
	public StudentPerformanceDetailResponse getStudentPerformanceDetail(UUID offeringId, UUID studentId, String teacherUsername) {
		CourseOffering offering = getOfferingForTeacher(offeringId, teacherUsername);
		Enrollment enrollment = enrollmentRepository.findByOfferingIdAndStudentId(offering.getId(), studentId)
				.orElseThrow(() -> new ResourceNotFoundException("Student enrollment not found in this course offering"));

		User student = enrollment.getStudent();
		StudentProfile profile = studentProfileRepository.findByUserId(student.getId()).orElse(null);

		List<Assignment> assignments = assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId());
		List<AssignmentGrade> grades = assignmentGradeRepository.findByEnrollmentId(enrollment.getId());
		Map<UUID, AssignmentGrade> gradeMap = grades.stream()
				.collect(Collectors.toMap(g -> g.getAssignment().getId(), g -> g, (a, b) -> a));

		List<AttendanceRecord> attendanceRecords = attendanceRecordRepository.findByEnrollmentId(enrollment.getId());

		return teacherMapper.toStudentPerformanceDetailResponse(offering, enrollment, profile, assignments, gradeMap, attendanceRecords);
	}

	private CourseOffering getOfferingForTeacher(UUID offeringId, String teacherUsername) {
		CourseOffering offering = courseOfferingRepository.findWithDetailsById(offeringId)
				.orElseThrow(() -> new ResourceNotFoundException("Course offering not found: " + offeringId));

		if (!offering.getTeacher().getUsername().equalsIgnoreCase(teacherUsername)) {
			throw new IllegalArgumentException("User " + teacherUsername + " is not the assigned teacher for this offering");
		}
		return offering;
	}

	private void recalculateEnrollmentMetrics(UUID enrollmentId) {
		Enrollment enrollment = enrollmentRepository.findById(enrollmentId).orElse(null);
		if (enrollment == null) return;

		UUID offeringId = enrollment.getOffering().getId();
		List<Assignment> assignments = assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offeringId);
		List<AssignmentGrade> grades = assignmentGradeRepository.findByEnrollmentId(enrollmentId);

		Map<UUID, BigDecimal> scoreMap = new HashMap<>();
		for (AssignmentGrade g : grades) {
			if (g.getScore() != null) {
				scoreMap.put(g.getAssignment().getId(), g.getScore());
			}
		}

		// Calculate current score using util
		BigDecimal currentScore = AcademicMetricsUtil.calculateCurrentScore(assignments, scoreMap);
		enrollment.setCurrentScore(currentScore);
		enrollment.setProjectedFinalScore(currentScore);

		// Calculate absence rate using util
		List<AttendanceRecord> attendanceRecords = attendanceRecordRepository.findByEnrollmentId(enrollmentId);
		BigDecimal absenceRate = AcademicMetricsUtil.calculateAbsenceRate(attendanceRecords);
		enrollment.setAbsenceRate(absenceRate);

		// Calculate risk score & risk indicator using util
		int missedCount = AcademicMetricsUtil.countMissedAssignments(assignments, scoreMap, LocalDate.now());
		BigDecimal missedPct = BigDecimal.ZERO;
		if (!assignments.isEmpty()) {
			missedPct = BigDecimal.valueOf(missedCount)
					.divide(BigDecimal.valueOf(assignments.size()), 4, RoundingMode.HALF_UP)
					.multiply(new BigDecimal("100"));
		}

		BigDecimal riskScore = AcademicMetricsUtil.calculateRiskScore(absenceRate, currentScore, missedPct);
		RiskLevel indicator = AcademicMetricsUtil.determineRiskLevel(riskScore);
		enrollment.setRiskIndicator(indicator);
		enrollmentRepository.save(enrollment);

		// Update student profile aggregate risk score
		UUID studentId = enrollment.getStudent().getId();
		studentProfileRepository.findByUserId(studentId).ifPresent(profile -> {
			List<Enrollment> studentEnrollments = enrollmentRepository.findByStudentId(studentId);
			if (!studentEnrollments.isEmpty()) {
				List<RiskLevel> indicators = studentEnrollments.stream()
						.map(Enrollment::getRiskIndicator)
						.collect(Collectors.toList());

				profile.setRiskLevel(AcademicMetricsUtil.determineOverallRiskLevel(indicators));
				profile.setCurrentRiskScore(riskScore);
				studentProfileRepository.save(profile);
			}
		});
	}

}
