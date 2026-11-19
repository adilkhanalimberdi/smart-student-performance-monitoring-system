package com.pm.course.backend.ai.insight;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.pm.course.backend.ai.AiConfiguration;
import com.pm.course.backend.ai.AiGateway;
import com.pm.course.backend.ai.AiProperties;
import com.pm.course.backend.ai.context.StudentContext;
import com.pm.course.backend.ai.context.StudentContextBuilder;
import com.pm.course.backend.ai.context.StudentContextRenderer;
import com.pm.course.backend.dto.response.AdvisorInsightResponse;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;
import com.pm.course.backend.exception.InsightCooldownException;
import com.pm.course.backend.model.entity.AiInsight;
import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.repository.AiInsightRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.event.RiskLevelChangedEvent;
import com.pm.course.backend.util.RiskEvaluator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.task.TaskExecutor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.event.TransactionalEventListener;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * The advisor's AI risk insight (US18, AI_ASSISTANT §2). It is generated in the background after a sync changed the
 * risk level (only for students with an advisor) or when the advisor asks, explains the stored score and never
 * changes it (D5). Callers check that the advisor may see the student.
 */
@Slf4j
@Service
public class InsightService implements DisposableBean {

	static final String LEVEL_CHANGE = "LEVEL_CHANGE";
	static final String MANUAL = "MANUAL";
	private static final int MAX_ATTEMPTS = 2;
	private static final int MAX_SUMMARY_LENGTH = 1500;
	private static final int MAX_NEXT_STEP_LENGTH = 600;
	private static final Set<String> FACTORS = Set.of(RiskEvaluator.ABSENCE, RiskEvaluator.CURRENT_GRADE, RiskEvaluator.GPA);

	private final AiProperties properties;
	private final AiGateway gateway;
	private final StudentContextBuilder contextBuilder;
	private final AiInsightRepository insightRepository;
	private final StudentProfileRepository studentProfileRepository;
	private final TaskExecutor executor;
	private final TransactionTemplate transactions;
	private final ObjectMapper objectMapper;
	private final Clock clock;
	private final String systemPrompt;
	/** Students whose insight is being generated right now; one job per student at a time. */
	private final Set<UUID> generating = ConcurrentHashMap.newKeySet();
	/** When an advisor last asked for an insight about a student, for the cooldown. */
	private final Cache<UUID, Instant> lastManualRequest;

	@Autowired
	public InsightService(AiProperties properties, AiGateway gateway, StudentContextBuilder contextBuilder,
						  AiInsightRepository insightRepository, StudentProfileRepository studentProfileRepository,
						  TransactionTemplate transactions, ObjectMapper objectMapper) {
		this(properties, gateway, contextBuilder, insightRepository, studentProfileRepository,
				AiConfiguration.newAiExecutor(), transactions, objectMapper, Clock.systemUTC());
	}

	InsightService(AiProperties properties, AiGateway gateway, StudentContextBuilder contextBuilder,
				   AiInsightRepository insightRepository, StudentProfileRepository studentProfileRepository,
				   TaskExecutor executor, TransactionTemplate transactions, ObjectMapper objectMapper, Clock clock) {
		this.properties = properties;
		this.gateway = gateway;
		this.contextBuilder = contextBuilder;
		this.insightRepository = insightRepository;
		this.studentProfileRepository = studentProfileRepository;
		this.executor = executor;
		this.transactions = transactions;
		this.objectMapper = objectMapper;
		this.clock = clock;
		this.systemPrompt = loadPrompt("ai/insight-system.st");
		this.lastManualRequest = Caffeine.newBuilder()
				.expireAfterWrite(properties.insightRegenerateCooldown().toMillis(), TimeUnit.MILLISECONDS)
				.maximumSize(10_000)
				.build();
	}

	/** A sync changed the level: explain it for the advisor, after the sync's transaction committed. */
	@TransactionalEventListener
	public void onRiskLevelChanged(RiskLevelChangedEvent event) {
		if (!properties.insightsOn()) {
			return;
		}
		boolean hasAdvisor = studentProfileRepository.findByUserId(event.studentId())
				.map(StudentProfile::getAdvisor).isPresent();
		if (!hasAdvisor) {
			return;
		}
		try {
			submit(event.studentId(), LEVEL_CHANGE);
		} catch (AiBusyException ex) {
			log.warn("Insight for student {} skipped: the AI queue is full", event.studentId());
		}
	}

	/** The latest insight with whether it is outdated and whether one is being generated. */
	public AdvisorInsightResponse getInsight(UUID studentId) {
		if (!properties.insightsOn()) {
			return new AdvisorInsightResponse(false, false, false, null);
		}
		Instant riskComputedAt = studentProfileRepository.findByUserId(studentId)
				.map(StudentProfile::getRiskComputedAt).orElse(null);
		AiInsight latest = insightRepository.findFirstByStudentIdOrderByGeneratedAtDesc(studentId).orElse(null);
		boolean stale = latest != null && !Objects.equals(latest.getSourceComputedAt(), riskComputedAt);
		return new AdvisorInsightResponse(true, generating.contains(studentId), stale,
				latest == null ? null : AdvisorInsightResponse.Insight.from(latest));
	}

	/**
	 * Starts a new insight the advisor asked for.
	 *
	 * @throws AiUnavailableException   insights are off
	 * @throws InsightCooldownException one was asked for about this student a short while ago
	 * @throws AiBusyException          the AI queue is full
	 */
	public void requestInsight(UUID studentId) {
		if (!properties.insightsOn()) {
			throw new AiUnavailableException();
		}
		if (generating.contains(studentId)) {
			return;
		}
		Instant now = clock.instant();
		Instant last = lastManualRequest.getIfPresent(studentId);
		if (last != null) {
			throw new InsightCooldownException(Duration.between(now, last.plus(properties.insightRegenerateCooldown())));
		}
		submit(studentId, MANUAL);
		lastManualRequest.put(studentId, now);
	}

	private void submit(UUID studentId, String trigger) {
		if (!generating.add(studentId)) {
			return;
		}
		try {
			executor.execute(() -> {
				try {
					generate(studentId, trigger);
				} finally {
					generating.remove(studentId);
				}
			});
		} catch (TaskRejectedException ex) {
			generating.remove(studentId);
			throw new AiBusyException(Duration.ofMinutes(1));
		}
	}

	/** Builds the context, asks the model, checks the answer and stores it. Never throws. */
	void generate(UUID studentId, String trigger) {
		long started = System.nanoTime();
		try {
			StudentContext context = contextBuilder.build(studentId, StudentContext.Audience.ADVISOR);
			StudentContext.Risk risk = context.risk();
			if (risk.score() == null || risk.level() == null) {
				log.info("Insight for student {} skipped: no risk score yet", studentId);
				return;
			}
			String expectedFactor = risk.drivers() == null || risk.drivers().isEmpty() ? null
					: risk.drivers().getFirst().metric();
			String userMessage = "<student_data>\n" + StudentContextRenderer.render(context) + "</student_data>";
			String model = properties.effectiveInsightModel();

			for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
				String answer = gateway.complete(new AiGateway.AiRequest(model, systemPrompt, userMessage, properties.insightMaxTokens()));
				Answer parsed = parse(answer);
				if (parsed != null && (expectedFactor == null || expectedFactor.equals(parsed.mainFactor()))) {
					store(studentId, context, parsed, model, trigger);
					log.info("Insight for student {} generated ({}) in {} ms", studentId, trigger,
							Duration.ofNanos(System.nanoTime() - started).toMillis());
					return;
				}
				log.info("Insight answer for student {} rejected ({}), attempt {}", studentId,
						parsed == null ? "unreadable" : "wrong main factor", attempt);
			}
			log.warn("Insight for student {} not generated: no valid answer", studentId);
		} catch (AiUnavailableException | AiBusyException | AiProviderException ex) {
			log.warn("Insight for student {} not generated: {}", studentId, ex.getClass().getSimpleName());
		} catch (RuntimeException ex) {
			log.error("Insight for student {} failed", studentId, ex);
		}
	}

	/** Stores the insight unless one explaining a newer score is already there (jobs can finish out of order). */
	private void store(UUID studentId, StudentContext context, Answer answer, String model, String trigger) {
		Instant source = context.risk().computedAt();
		transactions.executeWithoutResult(status -> {
			AiInsight latest = insightRepository.findFirstByStudentIdOrderByGeneratedAtDesc(studentId).orElse(null);
			if (latest != null && latest.getSourceComputedAt() != null && source != null
					&& source.isBefore(latest.getSourceComputedAt())) {
				log.info("Insight for student {} discarded: a newer one exists", studentId);
				return;
			}
			insightRepository.save(AiInsight.builder()
					.studentId(studentId)
					.summaryText(answer.summary())
					.recommendationText(answer.nextStep())
					.mainFactor(answer.mainFactor())
					.sourceRiskScore(context.risk().score())
					.sourceRiskLevel(context.risk().level())
					.sourceComputedAt(source)
					.model(model)
					.triggerType(trigger)
					.generatedAt(clock.instant())
					.build());
		});
	}

	record Answer(String summary, String nextStep, String mainFactor) {}

	/** The model's JSON, also when wrapped in a code fence; null when it is not a usable answer. */
	Answer parse(String answer) {
		if (answer == null) {
			return null;
		}
		int start = answer.indexOf('{');
		int end = answer.lastIndexOf('}');
		if (start < 0 || end <= start) {
			return null;
		}
		try {
			JsonNode json = objectMapper.readTree(answer.substring(start, end + 1));
			String summary = text(json, "summary", MAX_SUMMARY_LENGTH);
			String nextStep = text(json, "nextStep", MAX_NEXT_STEP_LENGTH);
			String factor = text(json, "mainFactor", 32);
			if (summary == null || nextStep == null || factor == null || !FACTORS.contains(factor)) {
				return null;
			}
			return new Answer(summary, nextStep, factor);
		} catch (RuntimeException ex) {
			return null;
		}
	}

	private static String text(JsonNode json, String field, int maxLength) {
		JsonNode node = json.get(field);
		if (node == null || !node.isString()) {
			return null;
		}
		String value = node.asString().strip();
		if (value.isEmpty() || value.length() > maxLength) {
			return null;
		}
		return value;
	}

	private static String loadPrompt(String path) {
		try {
			return new ClassPathResource(path).getContentAsString(StandardCharsets.UTF_8);
		} catch (IOException ex) {
			throw new UncheckedIOException("Missing prompt " + path, ex);
		}
	}

	@Override
	public void destroy() {
		if (executor instanceof ThreadPoolTaskExecutor pool) {
			pool.shutdown();
		}
	}

}
