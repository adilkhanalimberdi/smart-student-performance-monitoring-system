package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.CreateAssignmentRequest;
import com.pm.course.backend.dto.request.MarkAttendanceRequest;
import com.pm.course.backend.dto.request.SubmitGradesRequest;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.mapper.TeacherMapper;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.*;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.impl.TeacherServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class TeacherServiceTest {

	@Mock
	private CourseOfferingRepository courseOfferingRepository;
	@Mock
	private EnrollmentRepository enrollmentRepository;
	@Mock
	private AssignmentRepository assignmentRepository;
	@Mock
	private AssignmentGradeRepository assignmentGradeRepository;
	@Mock
	private ClassSessionRepository classSessionRepository;
	@Mock
	private AttendanceRecordRepository attendanceRecordRepository;
	@Mock
	private UserRepository userRepository;
	@Mock
	private StudentProfileRepository studentProfileRepository;

	@Spy
	private TeacherMapper teacherMapper = new TeacherMapper();

	@InjectMocks
	private TeacherServiceImpl teacherService;

	private User teacher;
	private User student;
	private Course course;
	private CourseOffering offering;
	private Enrollment enrollment;
	private Assignment assignment;

	@BeforeEach
	void setUp() {
		teacher = User.builder()
				.id(UUID.randomUUID())
				.username("weeebdev")
				.fullName("Adil Akhmetov")
				.email("teacher@test.com")
				.role(UserRole.TEACHER)
				.isActive(true)
				.build();

		student = User.builder()
				.id(UUID.randomUUID())
				.username("alimberdi")
				.fullName("Adilkhan Kerimshe")
				.email("student@test.com")
				.role(UserRole.STUDENT)
				.isActive(true)
				.build();

		course = Course.builder()
				.id(UUID.randomUUID())
				.code("MATH 201")
				.name("Calculus II")
				.credits(4)
				.build();

		offering = CourseOffering.builder()
				.id(UUID.randomUUID())
				.course(course)
				.teacher(teacher)
				.termName("Fall 2025")
				.section("A")
				.build();

		enrollment = Enrollment.builder()
				.id(UUID.randomUUID())
				.student(student)
				.offering(offering)
				.currentScore(new BigDecimal("90.00"))
				.projectedFinalScore(new BigDecimal("90.00"))
				.absenceRate(new BigDecimal("0.00"))
				.riskIndicator(RiskLevel.LOW)
				.build();

		assignment = Assignment.builder()
				.id(UUID.randomUUID())
				.offering(offering)
				.title("Problem Set 1")
				.type(AssignmentType.HOMEWORK)
				.weight(new BigDecimal("10.00"))
				.maxScore(new BigDecimal("100.00"))
				.dueDate(LocalDate.now().plusDays(7))
				.build();
	}

	@Test
	void getTeacherOfferings_returnsSummaryList() {
		when(courseOfferingRepository.findByTeacherUsername("weeebdev")).thenReturn(List.of(offering));
		when(enrollmentRepository.findByOfferingId(offering.getId())).thenReturn(List.of(enrollment));

		List<TeacherOfferingSummaryResponse> result = teacherService.getTeacherOfferings("weeebdev");

		assertThat(result).hasSize(1);
		assertThat(result.get(0).courseCode()).isEqualTo("MATH 201");
		assertThat(result.get(0).enrollmentCount()).isEqualTo(1);
		assertThat(result.get(0).lowRiskCount()).isEqualTo(1);
	}

	@Test
	void getOfferingDetail_returnsRosterAndAssignments() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(enrollmentRepository.findByOfferingId(offering.getId())).thenReturn(List.of(enrollment));
		when(assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId())).thenReturn(List.of(assignment));
		when(classSessionRepository.findByOfferingIdOrderBySessionDateDesc(offering.getId())).thenReturn(Collections.emptyList());

		TeacherOfferingDetailResponse detail = teacherService.getOfferingDetail(offering.getId(), "weeebdev");

		assertThat(detail.courseCode()).isEqualTo("MATH 201");
		assertThat(detail.roster()).hasSize(1);
		assertThat(detail.roster().get(0).studentName()).isEqualTo("Adilkhan Kerimshe");
		assertThat(detail.assignments()).hasSize(1);
		assertThat(detail.assignments().get(0).title()).isEqualTo("Problem Set 1");
	}

	@Test
	void createAssignment_savesAndReturnsAssignment() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(assignmentRepository.save(any(Assignment.class))).thenAnswer(invocation -> {
			Assignment a = invocation.getArgument(0);
			a.setId(UUID.randomUUID());
			return a;
		});

		CreateAssignmentRequest request = CreateAssignmentRequest.builder()
				.title("Problem Set 2")
				.type(AssignmentType.HOMEWORK)
				.weight(new BigDecimal("15.00"))
				.maxScore(new BigDecimal("100.00"))
				.dueDate(LocalDate.of(2025, 11, 1))
				.build();

		TeacherAssignmentResponse response = teacherService.createAssignment(offering.getId(), request, "weeebdev");

		assertThat(response.title()).isEqualTo("Problem Set 2");
		assertThat(response.weight()).isEqualTo(new BigDecimal("15.00"));
		verify(assignmentRepository).save(any(Assignment.class));
	}

	@Test
	void getGradebook_returnsGridData() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId())).thenReturn(List.of(assignment));
		when(enrollmentRepository.findByOfferingId(offering.getId())).thenReturn(List.of(enrollment));
		when(assignmentGradeRepository.findByEnrollmentOfferingId(offering.getId())).thenReturn(Collections.emptyList());

		TeacherGradebookResponse gradebook = teacherService.getGradebook(offering.getId(), "weeebdev");

		assertThat(gradebook.assignments()).hasSize(1);
		assertThat(gradebook.rows()).hasSize(1);
		assertThat(gradebook.rows().get(0).studentName()).isEqualTo("Adilkhan Kerimshe");
	}

	@Test
	void submitGrades_updatesGradesAndRecalculatesMetrics() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(userRepository.findByUsername("weeebdev")).thenReturn(Optional.of(teacher));
		when(enrollmentRepository.findById(enrollment.getId())).thenReturn(Optional.of(enrollment));
		when(assignmentRepository.findById(assignment.getId())).thenReturn(Optional.of(assignment));
		when(assignmentGradeRepository.findByAssignmentIdAndEnrollmentId(assignment.getId(), enrollment.getId()))
				.thenReturn(Optional.empty());

		// Mocks for metric recalculation
		when(assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId()))
				.thenReturn(List.of(assignment));
		AssignmentGrade savedGrade = AssignmentGrade.builder()
				.assignment(assignment)
				.enrollment(enrollment)
				.score(new BigDecimal("85.00"))
				.build();
		when(assignmentGradeRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(List.of(savedGrade));
		when(attendanceRecordRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(Collections.emptyList());
		when(studentProfileRepository.findByUserId(student.getId())).thenReturn(Optional.empty());

		SubmitGradesRequest.GradeEntry entry = SubmitGradesRequest.GradeEntry.builder()
				.enrollmentId(enrollment.getId())
				.assignmentId(assignment.getId())
				.score(new BigDecimal("85.00"))
				.build();
		SubmitGradesRequest request = SubmitGradesRequest.builder()
				.grades(List.of(entry))
				.build();

		teacherService.submitGrades(offering.getId(), request, "weeebdev");

		verify(assignmentGradeRepository).save(any(AssignmentGrade.class));
		verify(enrollmentRepository).save(enrollment);
		assertThat(enrollment.getCurrentScore()).isEqualTo(new BigDecimal("85.00"));
	}

	@Test
	void markAttendance_recordsAttendanceAndRecalculates() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(userRepository.findByUsername("weeebdev")).thenReturn(Optional.of(teacher));
		LocalDate date = LocalDate.of(2025, 9, 10);
		when(classSessionRepository.findByOfferingIdAndSessionDate(offering.getId(), date)).thenReturn(Optional.empty());
		ClassSession session = ClassSession.builder().id(UUID.randomUUID()).offering(offering).sessionDate(date).build();
		when(classSessionRepository.save(any(ClassSession.class))).thenReturn(session);
		when(enrollmentRepository.findById(enrollment.getId())).thenReturn(Optional.of(enrollment));
		when(attendanceRecordRepository.findBySessionIdAndEnrollmentId(session.getId(), enrollment.getId()))
				.thenReturn(Optional.empty());

		// Metric recalculation mocks
		when(assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId()))
				.thenReturn(Collections.emptyList());
		when(assignmentGradeRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(Collections.emptyList());
		AttendanceRecord record = AttendanceRecord.builder().status(AttendanceStatus.PRESENT).build();
		when(attendanceRecordRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(List.of(record));
		when(studentProfileRepository.findByUserId(student.getId())).thenReturn(Optional.empty());

		MarkAttendanceRequest request = MarkAttendanceRequest.builder()
				.sessionDate(date)
				.topic("Calculus Review")
				.records(List.of(MarkAttendanceRequest.AttendanceEntry.builder()
						.enrollmentId(enrollment.getId())
						.status(AttendanceStatus.PRESENT)
						.build()))
				.build();

		teacherService.markAttendance(offering.getId(), request, "weeebdev");

		verify(attendanceRecordRepository).save(any(AttendanceRecord.class));
		verify(enrollmentRepository).save(enrollment);
	}

	@Test
	void getStudentPerformanceDetail_returnsFullStudentDetails() {
		when(courseOfferingRepository.findWithDetailsById(offering.getId())).thenReturn(Optional.of(offering));
		when(enrollmentRepository.findByOfferingIdAndStudentId(offering.getId(), student.getId()))
				.thenReturn(Optional.of(enrollment));
		when(studentProfileRepository.findByUserId(student.getId())).thenReturn(Optional.of(
				StudentProfile.builder()
						.user(student)
						.faculty("Engineering")
						.program("Software Engineering")
						.studyYear(3)
						.cumulativeGpa(new BigDecimal("3.80"))
						.currentRiskScore(new BigDecimal("15.00"))
						.riskLevel(RiskLevel.LOW)
						.build()
		));
		when(assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId()))
				.thenReturn(List.of(assignment));
		when(assignmentGradeRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(Collections.emptyList());
		when(attendanceRecordRepository.findByEnrollmentId(enrollment.getId()))
				.thenReturn(Collections.emptyList());

		StudentPerformanceDetailResponse detail = teacherService.getStudentPerformanceDetail(offering.getId(), student.getId(), "weeebdev");

		assertThat(detail.studentName()).isEqualTo("Adilkhan Kerimshe");
		assertThat(detail.faculty()).isEqualTo("Engineering");
		assertThat(detail.courseCode()).isEqualTo("MATH 201");
		assertThat(detail.assignmentGrades()).hasSize(1);
	}

}
