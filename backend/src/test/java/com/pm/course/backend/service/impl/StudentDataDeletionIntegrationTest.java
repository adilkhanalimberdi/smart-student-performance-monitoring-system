package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.SduConnectionException;
import com.pm.course.backend.integration.sdu.SduApiClient;
import com.pm.course.backend.integration.sdu.TokenCipher;
import com.pm.course.backend.model.entity.*;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.*;
import com.pm.course.backend.service.SduSyncService;
import com.pm.course.backend.service.StudentDataDeletionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

/**
 * US4 "delete my data" against a real PostgreSQL: every table that points at the student is emptied for them (the
 * foreign keys would refuse a missed one), the SDU token is revoked first, and other accounts are untouched.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "spring.profiles.active=test")
@Testcontainers
class StudentDataDeletionIntegrationTest {

	@Container
	@ServiceConnection
	static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

	// Tables with a user or student column, and the column; a new one should be added here and to the deletion
	private static final List<String[]> STUDENT_COLUMNS = List.of(
			new String[]{"users", "id"}, new String[]{"student_profiles", "user_id"},
			new String[]{"refresh_tokens", "user_id"}, new String[]{"sdu_connections", "user_id"},
			new String[]{"sdu_login_codes", "user_id"}, new String[]{"sdu_sync_datasets", "student_id"},
			new String[]{"student_grades", "student_id"}, new String[]{"student_attendance", "student_id"},
			new String[]{"schedule_entries", "student_id"}, new String[]{"curriculum_courses", "student_id"},
			new String[]{"transcript_records", "student_id"}, new String[]{"risk_score_snapshots", "user_id"},
			new String[]{"academic_alerts", "user_id"}, new String[]{"academic_alerts", "related_student_id"},
			new String[]{"interventions", "student_id"}, new String[]{"ai_insights", "student_id"},
			new String[]{"ai_conversations", "owner_id"}, new String[]{"ai_conversations", "student_id"},
			new String[]{"ai_daily_usage", "user_id"}, new String[]{"ai_consents", "user_id"});

	@MockitoBean private SduApiClient sduApiClient;
	@Autowired private TokenCipher tokenCipher;
	@Autowired private StudentDataDeletionService deletionService;
	@Autowired private SduSyncService sduSyncService;
	@Autowired private JdbcTemplate jdbc;
	@Autowired private JwtService jwtService;
	@Value("${local.server.port}") private int port;
	@Autowired private UserRepository users;
	@Autowired private StudentProfileRepository profiles;
	@Autowired private RefreshTokenRepository refreshTokens;
	@Autowired private SduConnectionRepository connections;
	@Autowired private SduLoginCodeRepository loginCodes;
	@Autowired private SduSyncDatasetRepository datasets;
	@Autowired private StudentGradeRepository grades;
	@Autowired private StudentAttendanceRepository attendance;
	@Autowired private ScheduleEntryRepository schedule;
	@Autowired private CurriculumCourseRepository curriculum;
	@Autowired private TranscriptRecordRepository transcript;
	@Autowired private RiskScoreSnapshotRepository snapshots;
	@Autowired private AcademicAlertRepository alerts;
	@Autowired private InterventionRepository interventions;
	@Autowired private AiInsightRepository insights;
	@Autowired private AiConversationRepository conversations;
	@Autowired private AiMessageRepository messages;
	@Autowired private AiDailyUsageRepository usage;
	@Autowired private AiConsentRepository consents;

	private final String tag = UUID.randomUUID().toString().substring(0, 8);
	private User advisor;
	private User student;
	private User otherStudent;

	@BeforeEach
	void setUp() {
		advisor = users.save(User.builder().username("adv-" + tag).fullName("Advisor " + tag).role(UserRole.ADVISOR)
				.isActive(true).build());
		student = studentWithEverything("leaving");
		otherStudent = studentWithEverything("staying");
	}

	private User studentWithEverything(String name) {
		User user = users.save(User.builder().username(name + "-" + tag).fullName(name).email(name + tag + "@sdu.test")
				.sduStudentId(name + tag).role(UserRole.STUDENT).isActive(true).build());
		UUID id = user.getId();
		Instant now = Instant.now();
		profiles.save(StudentProfile.builder().user(user).advisor(advisor).cumulativeGpa(BigDecimal.ONE)
				.currentRiskScore(BigDecimal.TEN).riskLevel(RiskLevel.LOW).build());
		refreshTokens.save(RefreshToken.builder().token("refresh-" + name + tag).user(user).issuedAt(now)
				.expiration(now.plus(1, ChronoUnit.DAYS)).build());
		connections.save(SduConnection.builder().user(user).status(SduConnectionStatus.CONNECTED)
				.accessTokenEnc(tokenCipher.encrypt("sdu-token-" + name)).connectedAt(now).build());
		loginCodes.save(SduLoginCode.builder().codeHash("code-" + name + tag).userId(id).expiresAt(now.plusSeconds(60)).build());
		datasets.save(SduSyncDataset.builder().id(new SduSyncDatasetId(id, "grades")).lastAttemptAt(now).build());
		grades.save(StudentGrade.builder().studentId(id).year(2026).term(1).lesson("Physics").fetchedAt(now).build());
		attendance.save(StudentAttendance.builder().studentId(id).year(2026).term(1).lesson("Physics")
				.absencePercent(BigDecimal.ONE).fetchedAt(now).build());
		schedule.save(ScheduleEntry.builder().studentId(id).courseName("Physics").fetchedAt(now).build());
		curriculum.save(CurriculumCourse.builder().studentId(id).courseCode("PHY101").fetchedAt(now).build());
		transcript.save(TranscriptRecord.builder().studentId(id).courseCode("PHY101").fetchedAt(now).build());
		snapshots.save(RiskScoreSnapshot.builder().userId(id).score(BigDecimal.TEN).level(RiskLevel.LOW).computedAt(now).build());
		alerts.save(AcademicAlert.builder().userId(id).title("t").message("m").alertType("RISK_LEVEL_UP")
				.severity("WARNING").isRead(false).createdAt(now).build());
		alerts.save(AcademicAlert.builder().userId(advisor.getId()).relatedStudentId(id).title("t").message("m")
				.alertType("RISK_LEVEL_UP").severity("WARNING").isRead(false).createdAt(now).build());
		interventions.save(Intervention.builder().studentId(id).advisorId(advisor.getId()).note("Met " + name)
				.status(Intervention.Status.OPEN).build());
		insights.save(AiInsight.builder().studentId(id).summaryText("s").recommendationText("r")
				.sourceRiskScore(BigDecimal.TEN).build());
		AiConversation own = conversations.save(AiConversation.builder().ownerId(id).studentId(id).title("Mine").build());
		messages.save(AiMessage.builder().conversationId(own.getId()).role(AiMessage.Role.USER).content("q")
				.status(AiMessage.Status.COMPLETE).build());
		conversations.save(AiConversation.builder().ownerId(advisor.getId()).studentId(id).title("About " + name).build());
		usage.save(new AiDailyUsage(new AiDailyUsage.Key(id, LocalDate.now()), 1));
		consents.save(AiConsent.builder().userId(id).noticeVersion(1).providers("claude").acceptedAt(now).build());
		return user;
	}

	private int rowsIn(String[] table, UUID userId) {
		return jdbc.queryForObject("select count(*) from " + table[0] + " where " + table[1] + " = ?", Integer.class, userId);
	}

	private int rowsOf(UUID userId) {
		return STUDENT_COLUMNS.stream().mapToInt(table -> rowsIn(table, userId)).sum();
	}

	@Test
	void everyRowAboutTheStudentGoes_thenTheSduTokenIsRevoked() {
		assertThat(STUDENT_COLUMNS).allSatisfy(table -> assertThat(rowsIn(table, student.getId())).as(table[0]).isPositive());
		int otherRowsBefore = rowsOf(otherStudent.getId());

		deletionService.deleteAccount(student.getId());

		assertThat(rowsOf(student.getId())).isZero();
		assertThat(jdbc.queryForObject("select count(*) from ai_messages m left join ai_conversations c"
				+ " on c.id = m.conversation_id where c.id is null", Integer.class)).isZero();
		verify(sduApiClient, timeout(5000)).revoke("sdu-token-leaving");
		assertThat(rowsOf(otherStudent.getId())).isEqualTo(otherRowsBefore);
		assertThat(users.findById(advisor.getId())).isPresent();
	}

	@Test
	void theDeletedStudentsTokenIsRefused_andAnotherStudentDeletesOverHttp() throws Exception {
		String deletedToken = jwtService.generateToken(student);
		assertThat(send("DELETE", "/student/account", deletedToken)).isEqualTo(204);

		assertThat(send("GET", "/student/dashboard", deletedToken)).isEqualTo(401);
		assertThat(send("GET", "/student/dashboard", jwtService.generateToken(otherStudent))).isEqualTo(200);
		assertThat(send("DELETE", "/student/account", jwtService.generateToken(advisor))).isEqualTo(403);
	}

	@Test
	void signingInAgainUnderTheSameUsernameDoesNotReviveTheOldToken() throws Exception {
		String oldToken = jwtService.generateToken(student);
		deletionService.deleteAccount(student.getId());
		User again = users.save(User.builder().username(student.getUsername()).fullName("leaving")
				.sduStudentId(student.getSduStudentId()).role(UserRole.STUDENT).isActive(true).build());
		profiles.save(StudentProfile.builder().user(again).cumulativeGpa(BigDecimal.ZERO)
				.currentRiskScore(BigDecimal.ZERO).riskLevel(RiskLevel.LOW).build());

		assertThat(send("GET", "/student/dashboard", oldToken)).isEqualTo(401);
		assertThat(send("GET", "/student/dashboard", jwtService.generateToken(again))).isEqualTo(200);
	}

	private int send(String method, String path, String token) throws Exception {
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + path))
				.header("Authorization", "Bearer " + token)
				.method(method, HttpRequest.BodyPublishers.noBody())
				.build();
		try (HttpClient client = HttpClient.newHttpClient()) {
			return client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
		}
	}

	@Test
	void theSharedDemoAccountCannotBeDeleted() {
		User demo = users.save(User.builder().username("demo-" + tag).fullName("Demo").role(UserRole.STUDENT)
				.isActive(true).build());

		assertThatThrownBy(() -> deletionService.deleteAccount(demo.getId())).isInstanceOf(IllegalStateException.class);
		assertThat(users.findById(demo.getId())).isPresent();
	}

	@Test
	void staffAccountsAreRefused() {
		assertThatThrownBy(() -> deletionService.deleteAccount(advisor.getId())).isInstanceOf(IllegalStateException.class);
		assertThat(users.findById(advisor.getId())).isPresent();
	}

	@Test
	void aRunningSyncBlocksTheDeletion_andNothingIsLost() {
		sduSyncService.runWithoutSync(student.getId(), () ->
				assertThatThrownBy(() -> deletionService.deleteAccount(student.getId()))
						.isInstanceOf(SduConnectionException.class)
						.hasMessageContaining("try again"));

		assertThat(users.findById(student.getId())).isPresent();
		assertThat(grades.findByStudentIdOrderByYearDescTermDescLessonAsc(student.getId())).hasSize(1);
	}

}
