package com.pm.course.backend.bootstrap;

import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.*;
import com.pm.course.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.NullMarked;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Slf4j
@Component
@Profile("!prod")
@RequiredArgsConstructor
public class DatabaseDataSeeder implements CommandLineRunner {

	private final UserRepository userRepository;
	private final PasswordEncoder passwordEncoder;
	private final StudentProfileRepository studentProfileRepository;
	private final CourseRepository courseRepository;
	private final CourseOfferingRepository courseOfferingRepository;
	private final EnrollmentRepository enrollmentRepository;
	private final AssignmentRepository assignmentRepository;
	private final AssignmentGradeRepository assignmentGradeRepository;
	private final ClassSessionRepository classSessionRepository;
	private final AttendanceRecordRepository attendanceRecordRepository;

	@Override
	@NullMarked
	@Transactional(rollbackFor = Exception.class)
	public void run(String... args) {
		log.info("Checking database seed status...");

		// 1. Seed or retrieve users
		User admin = getOrCreateUser("admin", "admin123", "admin@spms.local", "System Administrator", UserRole.ADMIN);
		User teacher = getOrCreateUser("weeebdev", "adil123", "adil.akhmetov@sdu.edu.kz", "Adil Akhmetov", UserRole.TEACHER);
		User advisor = getOrCreateUser("advisor", "advisor123", "advisor@sdu.edu.kz", "Academic Advisor", UserRole.ADVISOR);

		User alimberdi = getOrCreateUser("alimberdi", "adilkhan21", "adilkhankerimshe@gmail.com", "Adilkhan Kerimshe", UserRole.STUDENT);
		User devon = getOrCreateUser("devon", "student123", "devon.callahan@sdu.edu.kz", "Devon Callahan", UserRole.STUDENT);
		User priya = getOrCreateUser("priya", "student123", "priya.nambiar@sdu.edu.kz", "Priya Nambiar", UserRole.STUDENT);
		User liam = getOrCreateUser("liam", "student123", "liam.oduya@sdu.edu.kz", "Liam Oduya", UserRole.STUDENT);
		User elena = getOrCreateUser("elena", "student123", "elena.rostova@sdu.edu.kz", "Elena Rostova", UserRole.STUDENT);

		List<User> students = List.of(alimberdi, devon, priya, liam, elena);

		// 2. Student profiles
		createProfileIfNotExists(alimberdi, "Engineering", "Software Engineering", 3, new BigDecimal("3.85"), 90, new BigDecimal("12.50"), RiskLevel.LOW, advisor);
		createProfileIfNotExists(devon, "Engineering", "Computer Science", 3, new BigDecimal("2.40"), 84, new BigDecimal("72.00"), RiskLevel.HIGH, advisor);
		createProfileIfNotExists(priya, "Science", "Applied Mathematics", 2, new BigDecimal("3.65"), 62, new BigDecimal("24.00"), RiskLevel.LOW, advisor);
		createProfileIfNotExists(liam, "Engineering", "Information Systems", 3, new BigDecimal("2.95"), 80, new BigDecimal("45.00"), RiskLevel.MEDIUM, advisor);
		createProfileIfNotExists(elena, "Science", "Physics", 2, new BigDecimal("3.40"), 58, new BigDecimal("18.00"), RiskLevel.LOW, advisor);

		// 3. Courses
		Course math201 = getOrCreateCourse("MATH 201", "Calculus II", "Multivariable calculus, series, vectors, partial derivatives.", 4);
		Course phys101 = getOrCreateCourse("PHYS 101", "General Physics I", "Classical mechanics, thermodynamics, oscillations and waves.", 4);
		Course cs310 = getOrCreateCourse("CS 310", "Algorithms & Data Structures", "Analysis of algorithms, trees, graphs, dynamic programming.", 3);

		// 4. Offerings for Teacher (weeebdev)
		CourseOffering offeringMath = getOrCreateOffering(math201, teacher, "Fall 2025", "A");
		CourseOffering offeringPhys = getOrCreateOffering(phys101, teacher, "Fall 2025", "B");

		// 5. Enrollments for both offerings
		Map<UUID, Enrollment> mathEnrollments = new HashMap<>();
		Map<UUID, Enrollment> physEnrollments = new HashMap<>();

		for (User s : students) {
			BigDecimal mathScore = s.getUsername().equals("devon") ? new BigDecimal("54.00") :
					(s.getUsername().equals("liam") ? new BigDecimal("71.50") : new BigDecimal("91.00"));
			BigDecimal mathAbsence = s.getUsername().equals("devon") ? new BigDecimal("33.33") :
					(s.getUsername().equals("liam") ? new BigDecimal("20.00") : new BigDecimal("0.00"));
			RiskLevel mathRisk = s.getUsername().equals("devon") ? RiskLevel.HIGH :
					(s.getUsername().equals("liam") ? RiskLevel.MEDIUM : RiskLevel.LOW);

			Enrollment em = getOrCreateEnrollment(s, offeringMath, mathScore, mathScore, mathAbsence, mathRisk);
			mathEnrollments.put(s.getId(), em);

			BigDecimal physScore = s.getUsername().equals("devon") ? new BigDecimal("58.00") :
					(s.getUsername().equals("liam") ? new BigDecimal("68.00") : new BigDecimal("88.50"));
			BigDecimal physAbsence = s.getUsername().equals("devon") ? new BigDecimal("40.00") :
					(s.getUsername().equals("liam") ? new BigDecimal("20.00") : new BigDecimal("5.00"));
			RiskLevel physRisk = s.getUsername().equals("devon") ? RiskLevel.HIGH :
					(s.getUsername().equals("liam") ? RiskLevel.MEDIUM : RiskLevel.LOW);

			Enrollment ep = getOrCreateEnrollment(s, offeringPhys, physScore, physScore, physAbsence, physRisk);
			physEnrollments.put(s.getId(), ep);
		}

		// 6. Assignments for MATH 201
		Assignment ps1 = getOrCreateAssignment(offeringMath, "Problem Set 1", AssignmentType.HOMEWORK, new BigDecimal("10.00"), new BigDecimal("100.00"), LocalDate.of(2025, 9, 20));
		Assignment ps2 = getOrCreateAssignment(offeringMath, "Problem Set 2", AssignmentType.HOMEWORK, new BigDecimal("10.00"), new BigDecimal("100.00"), LocalDate.of(2025, 10, 15));
		Assignment mathMidterm = getOrCreateAssignment(offeringMath, "Midterm Exam", AssignmentType.MIDTERM, new BigDecimal("35.00"), new BigDecimal("100.00"), LocalDate.of(2025, 11, 10));
		Assignment mathFinal = getOrCreateAssignment(offeringMath, "Final Exam", AssignmentType.FINAL, new BigDecimal("45.00"), new BigDecimal("100.00"), LocalDate.of(2025, 12, 18));

		// Assignments for PHYS 101
		Assignment lab1 = getOrCreateAssignment(offeringPhys, "Lab Report 1: Kinematics", AssignmentType.LAB, new BigDecimal("15.00"), new BigDecimal("50.00"), LocalDate.of(2025, 9, 25));
		Assignment lab2 = getOrCreateAssignment(offeringPhys, "Lab Report 2: Momentum", AssignmentType.LAB, new BigDecimal("15.00"), new BigDecimal("50.00"), LocalDate.of(2025, 10, 22));
		Assignment physMidterm = getOrCreateAssignment(offeringPhys, "Midterm Test", AssignmentType.MIDTERM, new BigDecimal("30.00"), new BigDecimal("100.00"), LocalDate.of(2025, 11, 14));
		Assignment physFinal = getOrCreateAssignment(offeringPhys, "Final Exam", AssignmentType.FINAL, new BigDecimal("40.00"), new BigDecimal("100.00"), LocalDate.of(2025, 12, 20));

		// 7. Initial assignment grades
		seedGrade(ps1, mathEnrollments.get(alimberdi.getId()), new BigDecimal("95.00"), teacher);
		seedGrade(ps2, mathEnrollments.get(alimberdi.getId()), new BigDecimal("92.00"), teacher);
		seedGrade(mathMidterm, mathEnrollments.get(alimberdi.getId()), new BigDecimal("89.00"), teacher);

		seedGrade(ps1, mathEnrollments.get(devon.getId()), new BigDecimal("55.00"), teacher);
		seedGrade(ps2, mathEnrollments.get(devon.getId()), new BigDecimal("48.00"), teacher);
		seedGrade(mathMidterm, mathEnrollments.get(devon.getId()), new BigDecimal("56.00"), teacher);

		seedGrade(ps1, mathEnrollments.get(priya.getId()), new BigDecimal("98.00"), teacher);
		seedGrade(ps2, mathEnrollments.get(priya.getId()), new BigDecimal("96.00"), teacher);
		seedGrade(mathMidterm, mathEnrollments.get(priya.getId()), new BigDecimal("94.00"), teacher);

		seedGrade(ps1, mathEnrollments.get(liam.getId()), new BigDecimal("74.00"), teacher);
		seedGrade(ps2, mathEnrollments.get(liam.getId()), new BigDecimal("70.00"), teacher);
		seedGrade(mathMidterm, mathEnrollments.get(liam.getId()), new BigDecimal("72.00"), teacher);

		seedGrade(ps1, mathEnrollments.get(elena.getId()), new BigDecimal("88.00"), teacher);
		seedGrade(ps2, mathEnrollments.get(elena.getId()), new BigDecimal("91.00"), teacher);
		seedGrade(mathMidterm, mathEnrollments.get(elena.getId()), new BigDecimal("86.00"), teacher);

		// PHYS 101 grades
		seedGrade(lab1, physEnrollments.get(alimberdi.getId()), new BigDecimal("46.00"), teacher);
		seedGrade(lab2, physEnrollments.get(alimberdi.getId()), new BigDecimal("48.00"), teacher);
		seedGrade(physMidterm, physEnrollments.get(alimberdi.getId()), new BigDecimal("88.00"), teacher);

		seedGrade(lab1, physEnrollments.get(devon.getId()), new BigDecimal("28.00"), teacher);
		seedGrade(lab2, physEnrollments.get(devon.getId()), new BigDecimal("30.00"), teacher);
		seedGrade(physMidterm, physEnrollments.get(devon.getId()), new BigDecimal("55.00"), teacher);

		// 8. Class sessions and attendance records
		ClassSession s1Math = getOrCreateSession(offeringMath, LocalDate.of(2025, 9, 8), "Intro to Series and Sequences");
		ClassSession s2Math = getOrCreateSession(offeringMath, LocalDate.of(2025, 9, 15), "Power Series & Taylor Expansions");
		ClassSession s3Math = getOrCreateSession(offeringMath, LocalDate.of(2025, 9, 22), "Vectors in Euclidean Space");

		for (User s : students) {
			AttendanceStatus st1 = s.getUsername().equals("devon") ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT;
			AttendanceStatus st2 = s.getUsername().equals("liam") ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
			AttendanceStatus st3 = s.getUsername().equals("devon") ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT;

			seedAttendance(s1Math, mathEnrollments.get(s.getId()), st1, teacher);
			seedAttendance(s2Math, mathEnrollments.get(s.getId()), st2, teacher);
			seedAttendance(s3Math, mathEnrollments.get(s.getId()), st3, teacher);
		}

		ClassSession s1Phys = getOrCreateSession(offeringPhys, LocalDate.of(2025, 9, 9), "Kinematics in 2D");
		ClassSession s2Phys = getOrCreateSession(offeringPhys, LocalDate.of(2025, 9, 16), "Newton's Laws and Applications");

		for (User s : students) {
			AttendanceStatus st1 = s.getUsername().equals("devon") ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT;
			AttendanceStatus st2 = s.getUsername().equals("devon") ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT;

			seedAttendance(s1Phys, physEnrollments.get(s.getId()), st1, teacher);
			seedAttendance(s2Phys, physEnrollments.get(s.getId()), st2, teacher);
		}

		log.info("Database academic data seeded successfully for teacher '{}' with 2 courses and real student roster.", teacher.getUsername());
	}

	private User getOrCreateUser(String username, String rawPassword, String email, String fullName, UserRole role) {
		return userRepository.findByUsername(username).orElseGet(() ->
				userRepository.save(User.builder()
						.username(username)
						.password(passwordEncoder.encode(rawPassword))
						.email(email)
						.fullName(fullName)
						.role(role)
						.isActive(true)
						.build())
		);
	}

	private void createProfileIfNotExists(User user, String faculty, String program, int studyYear,
	                                      BigDecimal gpa, int credits, BigDecimal riskScore, RiskLevel riskLevel, User advisor) {
		if (studentProfileRepository.findByUserId(user.getId()).isEmpty()) {
			StudentProfile profile = StudentProfile.builder()
					.user(user)
					.faculty(faculty)
					.program(program)
					.studyYear(studyYear)
					.cumulativeGpa(gpa)
					.totalCredits(credits)
					.currentRiskScore(riskScore)
					.riskLevel(riskLevel)
					.advisor(advisor)
					.build();
			studentProfileRepository.save(profile);
		}
	}

	private Course getOrCreateCourse(String code, String name, String description, int credits) {
		return courseRepository.findByCode(code).orElseGet(() ->
				courseRepository.save(Course.builder()
						.code(code)
						.name(name)
						.description(description)
						.credits(credits)
						.build())
		);
	}

	private CourseOffering getOrCreateOffering(Course course, User teacher, String termName, String section) {
		List<CourseOffering> offerings = courseOfferingRepository.findByTeacherId(teacher.getId());
		for (CourseOffering o : offerings) {
			if (o.getCourse().getCode().equals(course.getCode()) && o.getSection().equals(section)) {
				return o;
			}
		}
		return courseOfferingRepository.save(CourseOffering.builder()
				.course(course)
				.teacher(teacher)
				.termName(termName)
				.section(section)
				.build());
	}

	private Enrollment getOrCreateEnrollment(User student, CourseOffering offering, BigDecimal score,
	                                         BigDecimal projScore, BigDecimal absenceRate, RiskLevel risk) {
		return enrollmentRepository.findByOfferingIdAndStudentId(offering.getId(), student.getId()).orElseGet(() ->
				enrollmentRepository.save(Enrollment.builder()
						.student(student)
						.offering(offering)
						.currentScore(score)
						.projectedFinalScore(projScore)
						.absenceRate(absenceRate)
						.riskIndicator(risk)
						.build())
		);
	}

	private Assignment getOrCreateAssignment(CourseOffering offering, String title, AssignmentType type,
	                                         BigDecimal weight, BigDecimal maxScore, LocalDate dueDate) {
		List<Assignment> existing = assignmentRepository.findByOfferingIdOrderByDueDateAscCreatedAtAsc(offering.getId());
		for (Assignment a : existing) {
			if (a.getTitle().equalsIgnoreCase(title)) {
				return a;
			}
		}
		return assignmentRepository.save(Assignment.builder()
				.offering(offering)
				.title(title)
				.type(type)
				.weight(weight)
				.maxScore(maxScore)
				.dueDate(dueDate)
				.build());
	}

	private void seedGrade(Assignment assignment, Enrollment enrollment, BigDecimal score, User teacher) {
		if (assignmentGradeRepository.findByAssignmentIdAndEnrollmentId(assignment.getId(), enrollment.getId()).isEmpty()) {
			assignmentGradeRepository.save(AssignmentGrade.builder()
					.assignment(assignment)
					.enrollment(enrollment)
					.score(score)
					.gradedBy(teacher)
					.gradedAt(Instant.now())
					.build());
		}
	}

	private ClassSession getOrCreateSession(CourseOffering offering, LocalDate sessionDate, String topic) {
		return classSessionRepository.findByOfferingIdAndSessionDate(offering.getId(), sessionDate).orElseGet(() ->
				classSessionRepository.save(ClassSession.builder()
						.offering(offering)
						.sessionDate(sessionDate)
						.topic(topic)
						.build())
		);
	}

	private void seedAttendance(ClassSession session, Enrollment enrollment, AttendanceStatus status, User teacher) {
		if (attendanceRecordRepository.findBySessionIdAndEnrollmentId(session.getId(), enrollment.getId()).isEmpty()) {
			attendanceRecordRepository.save(AttendanceRecord.builder()
					.session(session)
					.enrollment(enrollment)
					.status(status)
					.markedBy(teacher)
					.markedAt(Instant.now())
					.build());
		}
	}

}
