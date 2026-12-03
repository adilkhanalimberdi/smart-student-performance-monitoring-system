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
import com.pm.course.backend.dto.response.RiskDriverResponse;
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
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.stream.Collectors;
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
	private static final ZoneId ZONE = ZoneId.of("Asia/Almaty");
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
	/** Students whose level changed again while their insight was being written; they get one more run after it. */
	private final Set<UUID> changedWhileGenerating = ConcurrentHashMap.newKeySet();
	/** Students whose last attempt produced no insight, so the panel can say so and offer a retry. */
	private final Set<UUID> lastAttemptFailed = ConcurrentHashMap.newKeySet();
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
		if (generating.contains(event.studentId())) {
			// The running job explains the previous level; explain the new one right after it
			changedWhileGenerating.add(event.studentId());
			return;
		}
		submitInBackground(event.studentId());
	}

	private void submitInBackground(UUID studentId) {
		try {
			submit(studentId, LEVEL_CHANGE);
		} catch (AiBusyException ex) {
			log.warn("Insight for student {} skipped: the AI queue is full", studentId);
		}
	}

	/**
	 * The latest insight, whether it is outdated (the score or level is no longer the one it explains; a
	 * recalculation that ends at the same score does not count), whether one is being written, and whether the last
	 * attempt failed.
	 */
	public AdvisorInsightResponse getInsight(UUID studentId) {
		if (!properties.insightsOn()) {
			return new AdvisorInsightResponse(false, false, false, false, null);
		}
		StudentProfile profile = studentProfileRepository.findByUserId(studentId).orElse(null);
		AiInsight latest = insightRepository.findFirstByStudentIdOrderByGeneratedAtDesc(studentId).orElse(null);
		boolean stale = latest != null && profile != null
				&& (latest.getSourceRiskLevel() != profile.getRiskLevel()
				|| wholePoints(latest.getSourceRiskScore()).compareTo(wholePoints(profile.getCurrentRiskScore())) != 0);
		return new AdvisorInsightResponse(true, generating.contains(studentId), stale, lastAttemptFailed.contains(studentId),
				latest == null ? null : AdvisorInsightResponse.Insight.from(latest));
	}

	/**
	 * Starts a new insight the advisor asked for.
	 *
	 * @throws AiUnavailableException   insights are off
	 * @throws InsightCooldownException one was asked for about this student a short while ago
	 * @throws AiBusyException          the AI queue is full
	 * @throws IllegalStateException    the student's risk has never been computed, so there is nothing to explain
	 */
	public void requestInsight(UUID studentId) {
		if (!properties.insightsOn()) {
			throw new AiUnavailableException();
		}
		if (generating.contains(studentId)) {
			return;
		}
		boolean computed = studentProfileRepository.findByUserId(studentId)
				.map(StudentProfile::getRiskComputedAt).isPresent();
		if (!computed) {
			throw new IllegalStateException("This student's risk score has not been computed yet, so there is nothing to explain");
		}
		Instant now = clock.instant();
		Instant last = lastManualRequest.getIfPresent(studentId);
		if (last != null) {
			throw new InsightCooldownException(Duration.between(now, last.plus(properties.insightRegenerateCooldown())));
		}
		// Recorded before the job starts, so a job that fails at once can clear it again
		lastManualRequest.put(studentId, now);
		try {
			submit(studentId, MANUAL);
		} catch (AiBusyException ex) {
			lastManualRequest.invalidate(studentId);
			throw ex;
		}
	}

	private void submit(UUID studentId, String trigger) {
		if (!generating.add(studentId)) {
			return;
		}
		try {
			executor.execute(() -> {
				boolean stored = false;
				try {
					stored = generate(studentId, trigger);
				} finally {
					generating.remove(studentId);
					afterJob(studentId, trigger, stored);
				}
			});
		} catch (TaskRejectedException ex) {
			generating.remove(studentId);
			throw new AiBusyException(Duration.ofMinutes(1));
		}
	}

	private void afterJob(UUID studentId, String trigger, boolean stored) {
		if (stored) {
			lastAttemptFailed.remove(studentId);
		} else {
			lastAttemptFailed.add(studentId);
			if (MANUAL.equals(trigger)) {
				// A failed attempt the advisor asked for does not use up the cooldown
				lastManualRequest.invalidate(studentId);
			}
		}
		if (changedWhileGenerating.remove(studentId)) {
			submitInBackground(studentId);
		}
	}

	/**
	 * The parts of the score that may be named as the main factor: every part with the most points as the prompt
	 * shows them (whole points), or any part when none has points.
	 */
	static Set<String> acceptedFactors(List<RiskDriverResponse> drivers) {
		if (drivers == null || drivers.isEmpty()) {
			return FACTORS;
		}
		BigDecimal top = drivers.stream().map(driver -> wholePoints(driver.points())).max(BigDecimal::compareTo).orElseThrow();
		if (top.signum() == 0) {
			return FACTORS;
		}
		return drivers.stream()
				.filter(driver -> wholePoints(driver.points()).compareTo(top) == 0)
				.map(RiskDriverResponse::metric)
				.collect(Collectors.toUnmodifiableSet());
	}

	private static BigDecimal wholePoints(BigDecimal points) {
		return points == null ? BigDecimal.ZERO : points.setScale(0, RoundingMode.HALF_UP);
	}

	/** Builds the context, asks the model, checks the answer and stores it. Never throws; true when stored. */
	boolean generate(UUID studentId, String trigger) {
		long started = System.nanoTime();
		try {
			StudentContext context = contextBuilder.build(studentId, StudentContext.Audience.ADVISOR);
			StudentContext.Risk risk = context.risk();
			if (risk.computedAt() == null || risk.score() == null || risk.level() == null) {
				log.info("Insight for student {} skipped: no risk score yet", studentId);
				return false;
			}
			Instant startOfDay = LocalDate.now(clock.withZone(ZONE)).atStartOfDay(ZONE).toInstant();
			if (insightRepository.countByGeneratedAtGreaterThanEqual(startOfDay) >= properties.insightDailyMax()) {
				log.warn("Insight for student {} skipped: the daily number of insights is reached", studentId);
				return false;
			}
			Set<String> accepted = acceptedFactors(risk.drivers());
			String userMessage = "<student_data>\n" + StudentContextRenderer.render(context) + "</student_data>";

			for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
				AiGateway.AiAnswer answer = gateway.complete(AiGateway.AiRequest.single(AiGateway.Purpose.INSIGHT,
						systemPrompt, userMessage, properties.insightMaxTokens()));
				Answer parsed = parse(answer.text());
				if (parsed != null && accepted.contains(parsed.mainFactor())) {
					store(studentId, context, parsed, answer.model(), trigger);
					log.info("Insight for student {} generated ({}) in {} ms", studentId, trigger,
							Duration.ofNanos(System.nanoTime() - started).toMillis());
					return true;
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
		return false;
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
