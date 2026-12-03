package com.pm.course.backend.service.impl;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import java.time.LocalDate;
import org.springframework.data.domain.PageRequest;
import com.pm.course.backend.dto.request.AdminStudentFilter;
import com.pm.course.backend.dto.request.AdminUserFilter;
import com.pm.course.backend.dto.request.AdviseeFilter;
import com.pm.course.backend.dto.response.AdvisorStudentResponse;
import com.pm.course.backend.dto.response.CourseDetailResponse;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.AdminService;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.StudentDataService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.data.domain.Page;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * US16/US17 list queries against a real PostgreSQL: search, filters and paging run in the database, and the advisor's
 * list rows are filled for the whole page at once.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test")
@Testcontainers
class ListQueriesIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	@Autowired private UserRepository users;
	@Autowired private StudentProfileRepository profiles;
	@Autowired private SduConnectionRepository connections;
	@Autowired private SduSyncDatasetRepository datasets;
	@Autowired private RiskScoreSnapshotRepository snapshots;
	@Autowired private StudentAttendanceRepository attendance;
	@Autowired private StudentGradeRepository grades;
	@Autowired private ScheduleEntryRepository schedule;
	@Autowired private CurriculumCourseRepository curriculum;
	@Autowired private AcademicAlertRepository alerts;
	@Autowired private AdvisorService advisorService;
	@Autowired private AdminService adminService;
	@Autowired private StudentDataService studentDataService;
	@Autowired private JwtService jwtService;
	@Value("${local.server.port}") private int port;

	@Autowired
	private InterventionRepository interventions;
	@Autowired
	private AiConversationRepository aiConversations;
	@Autowired
	private AiDailyUsageRepository usage;
	private final String tag = UUID.randomUUID().toString().substring(0, 8);
	private User advisor;
	private User otherAdvisor;
	private final List<UUID> students = new ArrayList<>();

	private User user(String username, String fullName, UserRole role, String sduId) {
		return users.save(User.builder().username(username + "-" + tag).fullName(fullName).email(username + tag + "@sdu.test")
				.role(role).isActive(true).sduStudentId(sduId).build());
	}

	private StudentProfile student(String name, String sduId, User assigned, String score, RiskLevel level, boolean computed) {
		User user = user("s-" + sduId, name, UserRole.STUDENT, sduId + tag);
		students.add(user.getId());
		return profiles.save(StudentProfile.builder().user(user).advisor(assigned).program("Computer Science " + tag)
				.cumulativeGpa(BigDecimal.ZERO).currentRiskScore(new BigDecimal(score)).riskLevel(level)
				.riskComputedAt(computed ? Instant.now() : null).build());
	}

	private void connect(StudentProfile student, SduConnectionStatus status) {
		connections.save(SduConnection.builder().user(student.getUser()).status(status).accessTokenEnc("enc")
				.connectedAt(Instant.now()).lastSuccessAt(Instant.now().minus(1, ChronoUnit.HOURS))
				.expiresAt(Instant.now().plus(30, ChronoUnit.DAYS)).build());
	}

	@BeforeEach
	void setUp() {
		advisor = user("adv", "Advisor " + tag, UserRole.ADVISOR, null);
		otherAdvisor = user("adv2", "Other " + tag, UserRole.ADVISOR, null);

		StudentProfile aigerim = student("Aigerim Seitkali " + tag, "210001", advisor, "82.00", RiskLevel.HIGH, true);
		StudentProfile bolat = student("Bolat 100% Nurlan " + tag, "210002", advisor, "45.00", RiskLevel.MEDIUM, true);
		StudentProfile dana = student("Dana Ospan " + tag, "210003", advisor, "12.00", RiskLevel.LOW, true);
		student("Ernar Unassigned " + tag, "210004", null, "50.00", RiskLevel.MEDIUM, true);
		student("Farida Other " + tag, "210005", otherAdvisor, "60.00", RiskLevel.MEDIUM, false);

		connect(aigerim, SduConnectionStatus.CONNECTED);
		connect(bolat, SduConnectionStatus.CONNECTED);
		connect(dana, SduConnectionStatus.EXPIRED);
		datasets.save(SduSyncDataset.builder().id(new SduSyncDatasetId(bolat.getUserId(), "grades")).errorCode("timeout")
				.lastAttemptAt(Instant.now()).build());

		attendance.save(StudentAttendance.builder().studentId(aigerim.getUserId()).year(2026).term(1).lesson("Physics 1")
				.absencePercent(new BigDecimal("22.50")).fetchedAt(Instant.now()).build());
		Instant now = Instant.now();
		snapshots.save(RiskScoreSnapshot.builder().userId(aigerim.getUserId()).score(new BigDecimal("40")).level(RiskLevel.MEDIUM)
				.computedAt(now.minus(2, ChronoUnit.DAYS)).build());
		snapshots.save(RiskScoreSnapshot.builder().userId(aigerim.getUserId()).score(new BigDecimal("82")).level(RiskLevel.HIGH)
				.computedAt(now.minus(1, ChronoUnit.DAYS)).build());
		snapshots.save(RiskScoreSnapshot.builder().userId(aigerim.getUserId()).score(new BigDecimal("10")).level(RiskLevel.LOW)
				.computedAt(now.minus(5, ChronoUnit.DAYS)).build());
	}

	private Page<AdvisorStudentResponse> advisees(String search, RiskLevel level, boolean stale, String sort, int page, int size) {
		return advisorService.getAdvisees(advisor.getId(), new AdviseeFilter(search, level, stale, sort, page, size));
	}

	@Test
	void anAdvisorSeesOnlyTheirStudentsHighestRiskFirst() {
		Page<AdvisorStudentResponse> page = advisees(null, null, false, "risk", 0, 20);

		assertThat(page.getTotalElements()).isEqualTo(3);
		assertThat(page.getContent()).extracting(AdvisorStudentResponse::riskScore)
				.usingElementComparator(BigDecimal::compareTo)
				.containsExactly(new BigDecimal("82"), new BigDecimal("45"), new BigDecimal("12"));
	}

	@Test
	void searchIgnoresCaseMatchesTheSduIdAndTakesPercentLiterally() {
		assertThat(advisees("aigerim", null, false, "risk", 0, 20).getContent()).hasSize(1);
		assertThat(advisees("210003", null, false, "risk", 0, 20).getContent()).extracting(AdvisorStudentResponse::fullName)
				.allMatch(name -> name.startsWith("Dana"));
		assertThat(advisees("100%", null, false, "risk", 0, 20).getContent()).extracting(AdvisorStudentResponse::fullName)
				.allMatch(name -> name.startsWith("Bolat"));
		assertThat(advisees("1_0", null, false, "risk", 0, 20).getContent()).isEmpty();
	}

	@Test
	void levelAndStaleFiltersRunInTheDatabase() {
		assertThat(advisees(null, RiskLevel.HIGH, false, "risk", 0, 20).getContent()).hasSize(1);
		// Bolat: a dataset failed; Dana: connection expired; Aigerim: fine
		assertThat(advisees(null, null, true, "name", 0, 20).getContent()).extracting(AdvisorStudentResponse::fullName)
				.hasSize(2).allMatch(name -> name.startsWith("Bolat") || name.startsWith("Dana"));
	}

	@Test
	void pagesAreStableAndCounted() {
		Page<AdvisorStudentResponse> first = advisees(null, null, false, "name", 0, 2);
		Page<AdvisorStudentResponse> second = advisees(null, null, false, "name", 1, 2);

		assertThat(first.getTotalPages()).isEqualTo(2);
		assertThat(first.getContent()).hasSize(2);
		assertThat(second.getContent()).hasSize(1);
		assertThat(first.getContent()).extracting(AdvisorStudentResponse::id).doesNotContainAnyElementsOf(
				second.getContent().stream().map(AdvisorStudentResponse::id).toList());
	}

	@Test
	void rowsCarryTheMainFactorTrendFreshnessAndLastSuccess() {
		AdvisorStudentResponse aigerim = advisees("aigerim", null, false, "risk", 0, 20).getContent().getFirst();

		assertThat(aigerim.mainFactor()).isNotNull();
		assertThat(aigerim.mainFactor().metric()).isEqualTo("ABSENCE");
		assertThat(aigerim.mainFactor().course()).isEqualTo("Physics 1");
		assertThat(aigerim.trend()).as("82 after 40, the 10 is older").isEqualTo("RISING");
		assertThat(aigerim.isDataStale()).isFalse();
		assertThat(aigerim.lastSuccessAt()).isNotNull();

		AdvisorStudentResponse dana = advisees("dana", null, false, "risk", 0, 20).getContent().getFirst();
		assertThat(dana.isDataStale()).isTrue();
		assertThat(dana.trend()).isNull();
	}

	@Test
	void adminFiltersByAdvisorConnectionAndSearch() {
		AdminStudentFilter unassigned = new AdminStudentFilter(tag, null, false, null, false, false, false, "risk", 0, 20);
		assertThat(adminService.getStudents(unassigned).getContent()).extracting("fullName")
				.containsExactly("Ernar Unassigned " + tag);

		AdminStudentFilter expired = new AdminStudentFilter(tag, null, null, SduConnectionStatus.EXPIRED, false, false, false, "risk", 0, 20);
		assertThat(adminService.getStudents(expired).getContent()).extracting("fullName").containsExactly("Dana Ospan " + tag);

		AdminStudentFilter neverConnected = new AdminStudentFilter(tag, null, null, null, true, false, false, "name", 0, 20);
		assertThat(adminService.getStudents(neverConnected).getTotalElements()).isEqualTo(2);

		AdminStudentFilter ofOther = new AdminStudentFilter(null, otherAdvisor.getId(), null, null, false, false, false, "risk", 0, 20);
		assertThat(adminService.getStudents(ofOther).getContent()).extracting("fullName").containsExactly("Farida Other " + tag);

		AdminStudentFilter assigned = new AdminStudentFilter(tag, null, true, null, false, false, false, "risk", 0, 20);
		long all = adminService.getStudents(new AdminStudentFilter(tag, null, null, null, false, false, false, "risk", 0, 20)).getTotalElements();
		assertThat(adminService.getStudents(assigned).getTotalElements()).isEqualTo(all - 1);
	}

	@Test
	void adminListsAccessEndingSoonAndFailedSyncs() {
		StudentProfile ending = student("Gulnar Ending " + tag, "210006", advisor, "20.00", RiskLevel.LOW, true);
		connections.save(SduConnection.builder().user(ending.getUser()).status(SduConnectionStatus.CONNECTED).accessTokenEnc("enc")
				.connectedAt(Instant.now()).expiresAt(Instant.now().plus(6, ChronoUnit.DAYS)).build());
		StudentProfile later = student("Ilyas Later " + tag, "210009", advisor, "20.00", RiskLevel.LOW, true);
		connections.save(SduConnection.builder().user(later.getUser()).status(SduConnectionStatus.CONNECTED).accessTokenEnc("enc")
				.connectedAt(Instant.now()).expiresAt(Instant.now().plus(8, ChronoUnit.DAYS)).build());
		StudentProfile failed = student("Hamit Failed " + tag, "210007", advisor, "20.00", RiskLevel.LOW, true);
		connections.save(SduConnection.builder().user(failed.getUser()).status(SduConnectionStatus.CONNECTED).accessTokenEnc("enc")
				.connectedAt(Instant.now()).expiresAt(Instant.now().plus(30, ChronoUnit.DAYS)).lastSyncStatus(SyncStatus.FAILED).build());
		datasets.save(SduSyncDataset.builder().id(new SduSyncDatasetId(failed.getUserId(), "grades")).lastAttemptAt(Instant.now())
				.errorCode("timeout").consecutiveFailures(1).build());

		assertThat(adminService.getStudents(new AdminStudentFilter(tag, null, null, null, false, true, false, "name", 0, 20)).getContent())
				.as("the row flag agrees with the filter: 6 days is inside the admin's 7-day window")
				.extracting("fullName", "sduExpiresSoon").containsExactly(tuple("Gulnar Ending " + tag, true));
		assertThat(adminService.getStudents(new AdminStudentFilter(tag, null, null, null, false, false, true, "name", 0, 20)).getContent())
				.extracting("fullName", "datasetErrors").containsExactly(tuple("Hamit Failed " + tag, Map.of("grades", "timeout")));
	}

	@Test
	void followUpsAndChatsFollowTheStudentToTheNewAdvisor() {
		StudentProfile moved = student("Indira Moved " + tag, "210008", advisor, "20.00", RiskLevel.LOW, true);
		interventions.save(Intervention.builder().studentId(moved.getUserId()).advisorId(advisor.getId())
				.note("Met about absences").status(Intervention.Status.OPEN).build());
		aiConversations.save(AiConversation.builder().ownerId(advisor.getId()).studentId(moved.getUserId()).title("About Indira").build());
		assertThat(interventions.findOpenOfAssignedStudents(advisor.getId(), PageRequest.of(0, 20))).hasSize(1);
		assertThat(aiConversations.findByAdvisorAboutAssignedStudents(advisor.getId(), PageRequest.of(0, 20))).hasSize(1);

		moved.setAdvisor(otherAdvisor);
		profiles.saveAndFlush(moved);

		assertThat(interventions.findOpenOfAssignedStudents(advisor.getId(), PageRequest.of(0, 20))).isEmpty();
		assertThat(interventions.findOpenOfAssignedStudents(otherAdvisor.getId(), PageRequest.of(0, 20))).hasSize(1);
		assertThat(aiConversations.findByAdvisorAboutAssignedStudents(advisor.getId(), PageRequest.of(0, 20))).isEmpty();
		interventions.deleteAll();
		aiConversations.deleteAll();
	}

	@Test
	void questionsOfAllUsersAreSummedPerDay() {
		LocalDate day = LocalDate.of(2026, 1, 15);
		usage.save(new AiDailyUsage(new AiDailyUsage.Key(advisor.getId(), day), 3));
		usage.save(new AiDailyUsage(new AiDailyUsage.Key(otherAdvisor.getId(), day), 4));

		assertThat(usage.sumQuestionsOn(day)).isEqualTo(7);
		assertThat(usage.sumQuestionsOn(day.plusDays(1))).isZero();
		usage.deleteAll();
	}

	@Test
	void adminSearchFindsStudentsByProgram() {
		AdminStudentFilter byProgram = new AdminStudentFilter("computer science " + tag, null, null, null, false, false, false, "risk", 0, 20);

		assertThat(adminService.getStudents(byProgram).getTotalElements()).isEqualTo(students.size());
	}

	@Test
	void adminAccountsAreSearchedAndFiltered() {
		assertThat(adminService.getUsers(new AdminUserFilter("adv2-" + tag, null, null, 0, 20)).getContent())
				.extracting("fullName").containsExactly("Other " + tag);
		assertThat(adminService.getUsers(new AdminUserFilter(tag, UserRole.ADVISOR, true, 0, 20)).getTotalElements()).isEqualTo(2);
		assertThat(adminService.getUsers(new AdminUserFilter(tag, UserRole.ADVISOR, false, 0, 20)).getTotalElements()).isZero();
	}

	@Test
	void olderAlertsAreReachableAndUnreadCanBeFiltered() {
		UUID owner = students.getFirst();
		for (int i = 0; i < 25; i++) {
			alerts.save(AcademicAlert.builder().userId(owner).title("Alert " + i).message("m").alertType("RISK_LEVEL_UP")
					.severity("WARNING").isRead(i % 2 == 0).createdAt(Instant.now().minus(i, ChronoUnit.HOURS)).build());
		}

		assertThat(studentDataService.getAlertPage(owner, null, 1, 20).getContent()).hasSize(5);
		assertThat(studentDataService.getAlertPage(owner, null, 0, 20).getContent().getFirst().title()).isEqualTo("Alert 0");
		assertThat(studentDataService.getAlertPage(owner, false, 0, 100).getTotalElements()).isEqualTo(12);
	}

	@Test
	void theCoursePageBringsGradeAbsencesTimetableAndPlanTogether() {
		UUID id = student("Course Page " + tag, "210011", advisor, "20.00", RiskLevel.LOW, true).getUserId();
		Instant now = Instant.now();
		grades.save(StudentGrade.builder().studentId(id).year(2026).term(1).lesson("Databases").grade(new BigDecimal("82.00"))
				.credits(new BigDecimal("3.00")).fetchedAt(now).build());
		attendance.save(StudentAttendance.builder().studentId(id).year(2026).term(1).lesson("Databases")
				.absencePercent(new BigDecimal("12.50")).fetchedAt(now).build());
		attendance.save(StudentAttendance.builder().studentId(id).year(2026).term(1).lesson("Physics")
				.absencePercent(new BigDecimal("5.00")).fetchedAt(now).build());
		schedule.save(ScheduleEntry.builder().studentId(id).courseCode("INF 202").courseName("DATABASES").dayOfWeek("Monday")
				.startTime("10:00").endTime("10:50").fetchedAt(now).build());
		curriculum.save(CurriculumCourse.builder().studentId(id).courseCode("INF 202").courseName("Database Systems").semester(3)
				.fetchedAt(now).build());

		CourseDetailResponse course = studentDataService.getCourseDetail(id, "databases", null, null);
		assertThat(course.grade().grade()).isEqualByComparingTo("82");
		assertThat(course.grade().credits()).isEqualByComparingTo("3");
		assertThat(course.absencePercent()).isEqualByComparingTo("12.5");
		assertThat(course.schedule()).extracting("startTime").containsExactly("10:00");
		assertThat(course.studyPlan().courseCode()).as("linked through the timetable's course code").isEqualTo("INF 202");

		CourseDetailResponse ungraded = studentDataService.getCourseDetail(id, "Physics", null, null);
		assertThat(ungraded.grade()).isNull();
		assertThat(ungraded.absencePercent()).isEqualByComparingTo("5");
		assertThatThrownBy(() -> studentDataService.getCourseDetail(id, "Chemistry", null, null))
				.isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void theListApiAnswersWithContentAndPageMetadata() throws Exception {
		String token = jwtService.generateToken(advisor);
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/advisor/students?size=2&sort=name"))
				.header("Authorization", "Bearer " + token).GET().build();

		HttpResponse<String> response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());

		assertThat(response.statusCode()).isEqualTo(200);
		assertThat(response.body()).contains("\"content\":[").contains("\"totalElements\":3").contains("\"totalPages\":2")
				.contains("\"size\":2").contains("\"number\":0");
	}

}
