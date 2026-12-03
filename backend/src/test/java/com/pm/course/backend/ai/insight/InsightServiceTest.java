package com.pm.course.backend.ai.insight;

import com.pm.course.backend.ai.AiGateway;
import com.pm.course.backend.ai.AiProperties;
import com.pm.course.backend.ai.context.StudentContext;
import com.pm.course.backend.ai.context.StudentContextBuilder;
import com.pm.course.backend.dto.response.AdvisorInsightResponse;
import com.pm.course.backend.dto.response.RiskDriverResponse;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;
import com.pm.course.backend.exception.InsightCooldownException;
import com.pm.course.backend.model.entity.AiInsight;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.AiInsightRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.event.RiskLevelChangedEvent;
import com.pm.course.backend.util.RiskEvaluator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** US18 QA scenarios 1-3 and the rules of AI_ASSISTANT §2.2, with the model mocked. */
class InsightServiceTest {

	private static final UUID STUDENT = UUID.randomUUID();
	private static final Instant COMPUTED = Instant.parse("2026-11-19T03:05:00Z");
	private static final String VALID = """
			{"summary": "Absences drive this risk: Physics 1 is at 22.5% of classes missed.",
			 "nextStep": "Meet the student this week about Physics 1 attendance.", "mainFactor": "ABSENCE"}""";

	private final AiGateway gateway = mock(AiGateway.class);
	private final StudentContextBuilder contextBuilder = mock(StudentContextBuilder.class);
	private final AiInsightRepository insights = mock(AiInsightRepository.class);
	private final StudentProfileRepository profiles = mock(StudentProfileRepository.class);
	private final TransactionTemplate transactions = mock(TransactionTemplate.class);
	private InsightService service;
	private StudentProfile profile;

	private static AiProperties properties(boolean insightsEnabled) {
		return new AiProperties("key", "", "gemini-4-hydrogen", "", insightsEnabled, false, null, null, Duration.ofMinutes(10), null, null);
	}

	private final List<Runnable> queued = new ArrayList<>();

	private InsightService newService(AiProperties properties) {
		return newService(properties, Runnable::run);
	}

	private InsightService newService(AiProperties properties, org.springframework.core.task.TaskExecutor executor) {
		return new InsightService(properties, gateway, contextBuilder, insights, profiles, executor, transactions,
				JsonMapper.builder().build(), Clock.fixed(Instant.parse("2026-11-20T10:00:00Z"), ZoneOffset.UTC));
	}

	@BeforeEach
	void setUp() {
		service = newService(properties(true));
		profile = StudentProfile.builder().userId(STUDENT).advisor(User.builder().id(UUID.randomUUID()).build())
				.riskComputedAt(COMPUTED).currentRiskScore(new BigDecimal("72.00")).riskLevel(RiskLevel.HIGH).build();
		when(profiles.findByUserId(STUDENT)).thenReturn(Optional.of(profile));
		when(insights.findFirstByStudentIdOrderByGeneratedAtDesc(STUDENT)).thenReturn(Optional.empty());
		doAnswer(call -> {
			Consumer<TransactionStatus> callback = call.getArgument(0);
			callback.accept(null);
			return null;
		}).when(transactions).executeWithoutResult(any());
		when(contextBuilder.build(STUDENT, StudentContext.Audience.ADVISOR)).thenReturn(context());
	}

	private static StudentContext context() {
		RiskDriverResponse absence = new RiskDriverResponse(RiskEvaluator.ABSENCE, RiskLevel.MEDIUM, new BigDecimal("24"),
				new BigDecimal("22.5"), "Physics 1", new BigDecimal("22.5"), new BigDecimal("15"), new BigDecimal("25"));
		return new StudentContext(StudentContext.Audience.ADVISOR, LocalDate.of(2026, 11, 20), null, "CS", "Engineering", 2,
				null, new StudentContext.Freshness(true, COMPUTED, List.of(), true),
				new StudentContext.Risk(new BigDecimal("72.00"), RiskLevel.HIGH, COMPUTED, List.of(absence), List.of()),
				RiskEvaluator.Config.defaults(), null, List.of(), new StudentContext.Record(null, null, null),
				List.of(), List.of(), List.of(), List.of(), List.of());
	}

	private AiInsight savedInsight() {
		ArgumentCaptor<AiInsight> saved = ArgumentCaptor.forClass(AiInsight.class);
		verify(insights).save(saved.capture());
		return saved.getValue();
	}

	private static AiGateway.AiAnswer answer(String text) {
		return new AiGateway.AiAnswer(text, "test-model", 10, 5);
	}

	@Test
	void aLevelChangeStoresAnInsightThatExplainsTheStoredScore() {
		when(gateway.complete(any())).thenReturn(answer(VALID));

		service.onRiskLevelChanged(new RiskLevelChangedEvent(STUDENT, RiskLevel.LOW, RiskLevel.HIGH, new BigDecimal("72.00")));

		AiInsight insight = savedInsight();
		assertThat(insight.getSourceRiskScore()).isEqualByComparingTo("72.00");
		assertThat(insight.getSourceRiskLevel()).isEqualTo(RiskLevel.HIGH);
		assertThat(insight.getSourceComputedAt()).isEqualTo(COMPUTED);
		assertThat(insight.getMainFactor()).isEqualTo("ABSENCE");
		assertThat(insight.getTriggerType()).isEqualTo(InsightService.LEVEL_CHANGE);
		assertThat(insight.getSummaryText()).startsWith("Absences drive this risk");
		assertThat(insight.getRecommendationText()).contains("Physics 1 attendance");
		// D5: the insight never writes the risk
		verify(profiles, never()).save(any());
	}

	@Test
	void theModelGetsTheTopDriverInsideTheDataFence() {
		when(gateway.complete(any())).thenReturn(answer(VALID));

		service.generate(STUDENT, InsightService.MANUAL);

		ArgumentCaptor<AiGateway.AiRequest> request = ArgumentCaptor.forClass(AiGateway.AiRequest.class);
		verify(gateway).complete(request.capture());
		assertThat(request.getValue().turns().getFirst().text()).startsWith("<student_data>").endsWith("</student_data>")
				.contains("[ABSENCE]").contains("Physics 1").contains("22.5%");
		assertThat(request.getValue().systemPrompt()).contains("Never change it").contains("mainFactor");
		assertThat(request.getValue().purpose()).isEqualTo(AiGateway.Purpose.INSIGHT);
	}

	@Test
	void aProviderFailureStoresNothingAndThePanelStaysEmpty() {
		when(gateway.complete(any())).thenThrow(new AiProviderException("timeout"));

		service.generate(STUDENT, InsightService.MANUAL);

		verify(insights, never()).save(any());
		AdvisorInsightResponse response = service.getInsight(STUDENT);
		assertThat(response.isEnabled()).isTrue();
		assertThat(response.insight()).isNull();
		assertThat(response.isGenerating()).isFalse();
	}

	@Test
	void anAnswerNamingTheWrongMainFactorIsRetriedOnce() {
		when(gateway.complete(any())).thenReturn(answer(VALID.replace("\"ABSENCE\"", "\"GPA\"")), answer(VALID));

		service.generate(STUDENT, InsightService.MANUAL);

		verify(gateway, times(2)).complete(any());
		assertThat(savedInsight().getMainFactor()).isEqualTo("ABSENCE");
	}

	@Test
	void twoUnusableAnswersStoreNothing() {
		when(gateway.complete(any())).thenReturn(answer("I cannot help with that."), answer(VALID.replace("\"ABSENCE\"", "\"GPA\"")));

		service.generate(STUDENT, InsightService.MANUAL);

		verify(gateway, times(2)).complete(any());
		verify(insights, never()).save(any());
	}

	@Test
	void anAnswerInACodeFenceIsRead() {
		assertThat(service.parse("```json\n" + VALID + "\n```")).isNotNull();
		assertThat(service.parse("{\"summary\": \"x\", \"nextStep\": \"y\", \"mainFactor\": \"WEATHER\"}")).isNull();
		assertThat(service.parse("{\"summary\": \"\", \"nextStep\": \"y\", \"mainFactor\": \"GPA\"}")).isNull();
		assertThat(service.parse("not json")).isNull();
	}

	@Test
	void studentsWithoutAnAdvisorGetNoInsightOnALevelChange() {
		profile.setAdvisor(null);

		service.onRiskLevelChanged(new RiskLevelChangedEvent(STUDENT, RiskLevel.LOW, RiskLevel.HIGH, BigDecimal.TEN));

		verifyNoInteractions(gateway);
	}

	@Test
	void withInsightsOffNothingIsGeneratedAndThePanelIsHidden() {
		service = newService(properties(false));

		service.onRiskLevelChanged(new RiskLevelChangedEvent(STUDENT, RiskLevel.LOW, RiskLevel.HIGH, BigDecimal.TEN));

		verifyNoInteractions(gateway);
		assertThat(service.getInsight(STUDENT).isEnabled()).isFalse();
		assertThatThrownBy(() -> service.requestInsight(STUDENT)).isInstanceOf(AiUnavailableException.class);
	}

	@Test
	void anAdvisorCannotAskAgainDuringTheCooldown() {
		when(gateway.complete(any())).thenReturn(answer(VALID));
		service.requestInsight(STUDENT);

		assertThatThrownBy(() -> service.requestInsight(STUDENT))
				.isInstanceOfSatisfying(InsightCooldownException.class,
						ex -> assertThat(ex.getRetryAfter()).isEqualTo(Duration.ofMinutes(10)));
	}

	@Test
	void anInsightIsOutdatedOnlyWhenTheScoreOrLevelItExplainsChanged() {
		AiInsight insight = AiInsight.builder().studentId(STUDENT).summaryText("s").recommendationText("n")
				.sourceRiskScore(new BigDecimal("72.30")).sourceRiskLevel(RiskLevel.HIGH)
				.sourceComputedAt(COMPUTED.minusSeconds(86_400)).generatedAt(COMPUTED).build();
		when(insights.findFirstByStudentIdOrderByGeneratedAtDesc(STUDENT)).thenReturn(Optional.of(insight));

		assertThat(service.getInsight(STUDENT).isStale()).as("nightly recalculation at the same score").isFalse();

		profile.setCurrentRiskScore(new BigDecimal("80.00"));
		AdvisorInsightResponse response = service.getInsight(STUDENT);
		assertThat(response.isStale()).isTrue();
		assertThat(response.insight().summary()).isEqualTo("s");
	}

	@Test
	void aLevelChangeDuringARunningJobGetsOneMoreRunAfterIt() {
		service = newService(properties(true), queued::add);
		when(gateway.complete(any())).thenReturn(answer(VALID));
		RiskLevelChangedEvent event = new RiskLevelChangedEvent(STUDENT, RiskLevel.LOW, RiskLevel.HIGH, BigDecimal.TEN);

		service.onRiskLevelChanged(event);
		service.onRiskLevelChanged(event);
		assertThat(queued).hasSize(1);

		queued.removeFirst().run();
		assertThat(queued).as("the second change is explained after the first job").hasSize(1);
		queued.removeFirst().run();
		assertThat(queued).isEmpty();
		verify(insights, times(2)).save(any());
	}

	@Test
	void aFailedAttemptIsShownAndDoesNotUseTheCooldown() {
		when(gateway.complete(any())).thenThrow(new AiProviderException("provider_error"));

		service.requestInsight(STUDENT);

		assertThat(service.getInsight(STUDENT).hasFailed()).isTrue();
		doReturn(answer(VALID)).when(gateway).complete(any());
		service.requestInsight(STUDENT);
		assertThat(service.getInsight(STUDENT).hasFailed()).isFalse();
	}

	@Test
	void aStudentWhoseRiskWasNeverComputedGetsNoInsight() {
		profile.setRiskComputedAt(null);

		assertThatThrownBy(() -> service.requestInsight(STUDENT)).isInstanceOf(IllegalStateException.class);
		verifyNoInteractions(gateway);
	}

	@Test
	void anyPartWithTheMostWholePointsMayBeTheMainFactor() {
		RiskDriverResponse absence = driver(RiskEvaluator.ABSENCE, "12.40");
		RiskDriverResponse grade = driver(RiskEvaluator.CURRENT_GRADE, "12.30");
		RiskDriverResponse gpa = driver(RiskEvaluator.GPA, "3.00");

		assertThat(InsightService.acceptedFactors(List.of(absence, grade, gpa)))
				.containsExactlyInAnyOrder(RiskEvaluator.ABSENCE, RiskEvaluator.CURRENT_GRADE);
		assertThat(InsightService.acceptedFactors(List.of(driver(RiskEvaluator.ABSENCE, "0.00"), driver(RiskEvaluator.GPA, "0.00"))))
				.contains(RiskEvaluator.ABSENCE, RiskEvaluator.CURRENT_GRADE, RiskEvaluator.GPA);
	}

	private static RiskDriverResponse driver(String metric, String points) {
		return new RiskDriverResponse(metric, RiskLevel.LOW, new BigDecimal(points), null, null, null, null, null);
	}

	@Test
	void aLateAnswerForAnOlderScoreIsDiscarded() {
		AiInsight newer = AiInsight.builder().studentId(STUDENT).sourceComputedAt(COMPUTED.plusSeconds(60)).build();
		when(insights.findFirstByStudentIdOrderByGeneratedAtDesc(STUDENT)).thenReturn(Optional.of(newer));
		when(gateway.complete(any())).thenReturn(answer(VALID));

		service.generate(STUDENT, InsightService.LEVEL_CHANGE);

		verify(insights, never()).save(any());
	}

}
