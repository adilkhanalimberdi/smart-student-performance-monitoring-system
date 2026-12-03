package com.pm.course.backend.ai.chat;

import com.pm.course.backend.ai.AiConfiguration;
import com.pm.course.backend.ai.AiGateway;
import com.pm.course.backend.ai.AiProperties;
import com.pm.course.backend.ai.context.StudentContext;
import com.pm.course.backend.ai.context.StudentContextBuilder;
import com.pm.course.backend.ai.context.StudentContextRenderer;
import com.pm.course.backend.dto.response.AssistantConversationResponse;
import com.pm.course.backend.dto.response.AssistantMessageResponse;
import com.pm.course.backend.dto.response.CourseStatusResponse;
import com.pm.course.backend.exception.AiBusyException;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;
import com.pm.course.backend.exception.AssistantException;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.AiConsent;
import com.pm.course.backend.model.entity.AiConversation;
import com.pm.course.backend.model.entity.AiDailyUsage;
import com.pm.course.backend.model.entity.AiMessage;
import com.pm.course.backend.repository.AiConsentRepository;
import com.pm.course.backend.repository.AiConversationRepository;
import com.pm.course.backend.repository.AiDailyUsageRepository;
import com.pm.course.backend.repository.AiMessageRepository;
import com.pm.course.backend.service.AdvisorService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Consumer;

/**
 * The assistant chat (D7, AI_ASSISTANT section 3): a student talks about themselves, an advisor about one assigned
 * student per conversation. A question is stored at once and answered in the background (D28); the client reads
 * the answer when it is no longer PENDING. The context is built on the server for every answer; the model never
 * receives ids, emails or SDU ids (D6), and nothing it writes changes any data.
 */
@Slf4j
@Service
public class AssistantService implements DisposableBean {

	/** The user who asks: their id and whether they are an advisor (otherwise a student). */
	public record Viewer(UUID userId, boolean isAdvisor) {}

	private static final ZoneId ZONE = ZoneId.of("Asia/Almaty");
	private static final int MESSAGES_SHOWN = 100;
	private static final int CONVERSATIONS_PER_PAGE = 20;
	private static final int TITLE_LENGTH = 80;
	private static final String NEW_TITLE = "New conversation";
	/**
	 * An attempt still PENDING after this was lost and is shown as failed. Longer than the worst wait in the AI pool:
	 * 10 queued for 2 threads, each call at most 2 x 90 s at Claude and 90 s at the fallback. Answers lost in a restart
	 * are found at startup and do not wait for this.
	 */
	private static final Duration LOST_ANSWER_AFTER = Duration.ofMinutes(30);
	/** The text of the notice; raise it when the data the services receive changes. New services are asked about anyway. */
	private static final int NOTICE_VERSION = 2;
	/** How often a growing answer is saved for the reader who polls it (D28). */
	private static final Duration PARTIAL_EVERY = Duration.ofMillis(400);

	private final AiProperties aiProperties;
	private final AssistantProperties properties;
	private final AiGateway gateway;
	private final StudentContextBuilder contextBuilder;
	private final AiConversationRepository conversations;
	private final AiMessageRepository messages;
	private final AiConsentRepository consents;
	private final AiDailyUsageRepository usage;
	private final AdvisorService advisorService;
	private final TransactionTemplate transactions;
	private final TaskExecutor executor;
	private final Clock clock;
	private final String studentPrompt;
	private final String advisorPrompt;
	/** Per-user locks, so parallel questions cannot pass the daily limit or the one-at-a-time rule together. */
	private final ConcurrentHashMap<UUID, Object> userLocks = new ConcurrentHashMap<>();

	@Autowired
	public AssistantService(AiProperties aiProperties, AssistantProperties properties, AiGateway gateway,
							StudentContextBuilder contextBuilder, AiConversationRepository conversations,
							AiMessageRepository messages, AiConsentRepository consents, AiDailyUsageRepository usage,
							AdvisorService advisorService, TransactionTemplate transactions) {
		this(aiProperties, properties, gateway, contextBuilder, conversations, messages, consents, usage, advisorService,
				transactions, AiConfiguration.newAiExecutor(), Clock.systemUTC());
	}

	AssistantService(AiProperties aiProperties, AssistantProperties properties, AiGateway gateway,
					 StudentContextBuilder contextBuilder, AiConversationRepository conversations, AiMessageRepository messages,
					 AiConsentRepository consents, AiDailyUsageRepository usage, AdvisorService advisorService,
					 TransactionTemplate transactions, TaskExecutor executor, Clock clock) {
		this.aiProperties = aiProperties;
		this.properties = properties;
		this.gateway = gateway;
		this.contextBuilder = contextBuilder;
		this.conversations = conversations;
		this.messages = messages;
		this.consents = consents;
		this.usage = usage;
		this.advisorService = advisorService;
		this.transactions = transactions;
		this.executor = executor;
		this.clock = clock;
		this.studentPrompt = loadPrompt("ai/chat-student-system.st");
		this.advisorPrompt = loadPrompt("ai/chat-advisor-system.st");
	}

	/** Nothing is being answered yet when the application starts, so whatever is PENDING was lost in the restart. */
	@EventListener(ApplicationReadyEvent.class)
	public void failAnswersLostInARestart() {
		Integer lost = transactions.execute(status -> messages.failAllPending());
		if (lost != null && lost > 0) {
			log.warn("{} assistant answers were lost in a restart", lost);
		}
	}

	// ---- Consent (D6) ----

	public boolean hasConsent(UUID userId) {
		return consents.findById(userId)
				.filter(consent -> consent.getNoticeVersion() >= NOTICE_VERSION)
				.filter(consent -> List.of(consent.getProviders().split(",")).containsAll(aiProperties.providerCodes()))
				.isPresent();
	}

	public void consent(UUID userId) {
		if (!hasConsent(userId)) {
			AiConsent consent = consents.findById(userId).orElseGet(() -> AiConsent.builder().userId(userId).build());
			consent.setNoticeVersion(NOTICE_VERSION);
			consent.setProviders(String.join(",", aiProperties.providerCodes()));
			consents.save(consent);
		}
	}

	// ---- Conversations ----

	/** The viewer's conversations, newest first; an advisor may narrow them to one student. */
	public Page<AssistantConversationResponse> listConversations(Viewer viewer, UUID studentId, int page) {
		requireChat();
		var pageable = PageRequest.of(Math.max(0, page), CONVERSATIONS_PER_PAGE);
		if (viewer.isAdvisor() && studentId != null) {
			advisorService.checkAdvisee(viewer.userId(), studentId);
			return conversations.findByOwnerIdAndStudentIdOrderByUpdatedAtDesc(viewer.userId(), studentId, pageable)
					.map(AssistantConversationResponse::from);
		}
		Page<AiConversation> own = viewer.isAdvisor()
				? conversations.findByAdvisorAboutAssignedStudents(viewer.userId(), pageable)
				: conversations.findByOwnerIdOrderByUpdatedAtDesc(viewer.userId(), pageable);
		return own.map(AssistantConversationResponse::from);
	}

	/** Students always talk about themselves; an advisor names an assigned student. */
	public AssistantConversationResponse createConversation(Viewer viewer, UUID studentId) {
		requireChat();
		UUID about = studentFor(viewer, studentId);
		return AssistantConversationResponse.from(conversations.save(AiConversation.builder()
				.ownerId(viewer.userId()).studentId(about).title(NEW_TITLE).build()));
	}

	public void deleteConversation(Viewer viewer, UUID conversationId) {
		conversations.delete(owned(viewer, conversationId));
	}

	/**
	 * Deletes every conversation of the user (Settings, "Clear my conversations"). The daily question count stays,
	 * so clearing does not reset the limit. Returns how many were deleted.
	 */
	public int deleteAllConversations(UUID userId) {
		Integer deleted = transactions.execute(status -> conversations.deleteAllByOwnerId(userId));
		return deleted == null ? 0 : deleted;
	}

	/** The newest messages of a conversation, oldest first. Lost answers are shown as failed. */
	public List<AssistantMessageResponse> getMessages(Viewer viewer, UUID conversationId) {
		AiConversation conversation = owned(viewer, conversationId);
		checkStillAllowed(viewer, conversation);
		List<AiMessage> newest = messages.findByConversationIdOrderByCreatedAtDesc(conversation.getId(),
				PageRequest.of(0, MESSAGES_SHOWN));
		List<AiMessage> ordered = new ArrayList<>(newest);
		Collections.reverse(ordered);
		return ordered.stream().map(this::markLost).map(AssistantMessageResponse::from).toList();
	}

	// ---- One turn ----

	/**
	 * Stores the question and starts the answer. Returns the PENDING answer the client waits for.
	 *
	 * @throws AssistantException     consent missing, a question already being answered, or the daily limit reached
	 * @throws AiUnavailableException the chat is off
	 * @throws AiBusyException        the AI queue is full
	 */
	public AssistantMessageResponse ask(Viewer viewer, UUID conversationId, String question, UUID clientMessageId) {
		requireChat();
		AiConversation conversation = owned(viewer, conversationId);
		checkStillAllowed(viewer, conversation);
		requireConsent(viewer);
		String text = question.strip();
		AiMessage answer;
		synchronized (userLocks.computeIfAbsent(viewer.userId(), id -> new Object())) {
			if (clientMessageId != null) {
				var repeated = messages.findByConversationIdAndClientMessageId(conversation.getId(), clientMessageId);
				if (repeated.isPresent()) {
					return answerTo(repeated.get());
				}
			}
			if (hasPendingAnswer(conversation.getId())) {
				throw new AssistantException(HttpStatus.CONFLICT, AssistantException.CONVERSATION_BUSY,
						"The assistant is still answering your previous question");
			}
			AiDailyUsage used = usageWithinLimits(viewer);
			answer = transactions.execute(status -> {
				used.setQuestions(used.getQuestions() + 1);
				usage.save(used);
				messages.save(AiMessage.builder().conversationId(conversation.getId()).role(AiMessage.Role.USER)
						.content(text).status(AiMessage.Status.COMPLETE).clientMessageId(clientMessageId).build());
				if (NEW_TITLE.equals(conversation.getTitle())) {
					conversation.setTitle(title(text));
				}
				// Set by hand: after the first question the entity is unchanged, so auditing would not move it, and
				// the conversation must still come first in the list
				conversation.setUpdatedAt(clock.instant());
				conversations.save(conversation);
				return messages.save(AiMessage.builder().conversationId(conversation.getId())
						.role(AiMessage.Role.ASSISTANT).content("").status(AiMessage.Status.PENDING).build());
			});
		}
		submit(viewer, conversation, answer);
		return AssistantMessageResponse.from(answer);
	}

	/** Answers the last question again, in place of its failed answer. Only the newest message can be retried. */
	public AssistantMessageResponse retry(Viewer viewer, UUID conversationId, UUID messageId) {
		requireChat();
		AiConversation conversation = owned(viewer, conversationId);
		checkStillAllowed(viewer, conversation);
		requireConsent(viewer);
		AiMessage failed;
		synchronized (userLocks.computeIfAbsent(viewer.userId(), id -> new Object())) {
			failed = newest(conversation.getId())
					.filter(message -> message.getId().equals(messageId))
					.map(this::markLost)
					.filter(message -> message.getRole() == AiMessage.Role.ASSISTANT && message.getStatus() == AiMessage.Status.FAILED)
					.orElseThrow(() -> new ResourceNotFoundException("No failed answer to retry"));
			AiDailyUsage used = usageWithinLimits(viewer);
			AiMessage again = failed;
			failed = transactions.execute(status -> {
				used.setQuestions(used.getQuestions() + 1);
				usage.save(used);
				again.setStatus(AiMessage.Status.PENDING);
				again.setContent("");
				again.setAttempt(again.getAttempt() + 1);
				return messages.save(again);
			});
		}
		submit(viewer, conversation, failed);
		return AssistantMessageResponse.from(failed);
	}

	/**
	 * Today's usage of the viewer, when neither their own limit nor the one for the whole system is reached. Retries
	 * count too: each is another paid call.
	 */
	private AiDailyUsage usageWithinLimits(Viewer viewer) {
		LocalDate day = LocalDate.now(clock.withZone(ZONE));
		int limit = viewer.isAdvisor() ? properties.advisorDailyQuestions() : properties.studentDailyQuestions();
		var today = new AiDailyUsage.Key(viewer.userId(), day);
		AiDailyUsage used = usage.findById(today).orElseGet(() -> new AiDailyUsage(today, 0));
		if (used.getQuestions() >= limit) {
			throw new AssistantException(HttpStatus.TOO_MANY_REQUESTS, AssistantException.LIMIT_REACHED,
					"You have reached today's limit of " + limit + " questions. It resets at midnight.");
		}
		if (usage.sumQuestionsOn(day) >= properties.totalDailyQuestions()) {
			throw new AssistantException(HttpStatus.TOO_MANY_REQUESTS, AssistantException.LIMIT_REACHED,
					"The assistant has answered all it can today. It is back at midnight.");
		}
		return used;
	}

	/** Nothing was asked of the model, so the question does not count. */
	private void giveBackQuestion(Viewer viewer) {
		synchronized (userLocks.computeIfAbsent(viewer.userId(), id -> new Object())) {
			var today = new AiDailyUsage.Key(viewer.userId(), LocalDate.now(clock.withZone(ZONE)));
			usage.findById(today).filter(used -> used.getQuestions() > 0).ifPresent(used -> {
				used.setQuestions(used.getQuestions() - 1);
				usage.save(used);
			});
		}
	}

	private void submit(Viewer viewer, AiConversation conversation, AiMessage answer) {
		int attempt = answer.getAttempt();
		try {
			executor.execute(() -> answer(viewer, conversation, answer.getId(), attempt));
		} catch (TaskRejectedException ex) {
			finish(answer.getId(), attempt, AiMessage.Status.FAILED, "", null);
			giveBackQuestion(viewer);
			throw new AiBusyException(Duration.ofMinutes(1));
		}
	}

	/** Writes the answer; runs on the AI pool with no transaction open while the model thinks (D22). */
	void answer(Viewer viewer, AiConversation conversation, UUID answerId, int attempt) {
		long started = System.nanoTime();
		try {
			if (!isCurrent(answerId, attempt)) {
				// Asked again while this attempt waited in the queue; the new attempt answers
				return;
			}
			StudentContext context = contextBuilder.build(conversation.getStudentId(),
					viewer.isAdvisor() ? StudentContext.Audience.ADVISOR : StudentContext.Audience.STUDENT);
			AiGateway.AiAnswer reply = gateway.complete(new AiGateway.AiRequest(AiGateway.Purpose.CHAT,
					systemPrompt(viewer, context), turns(conversation.getId(), answerId), properties.maxTokens()),
					partialWriter(answerId, attempt));
			finish(answerId, attempt, AiMessage.Status.COMPLETE, reply.text().strip(), reply);
			log.info("Assistant answered in conversation {} in {} ms", conversation.getId(),
					Duration.ofNanos(System.nanoTime() - started).toMillis());
		} catch (AiUnavailableException | AiBusyException | AiProviderException ex) {
			log.warn("Assistant answer in conversation {} failed: {}", conversation.getId(), ex.getClass().getSimpleName());
			finish(answerId, attempt, AiMessage.Status.FAILED, "", null);
		} catch (RuntimeException ex) {
			log.error("Assistant answer in conversation {} failed", conversation.getId(), ex);
			finish(answerId, attempt, AiMessage.Status.FAILED, "", null);
		}
	}

	/** Saves the growing answer now and then, so the page can show it before it is finished. */
	private Consumer<String> partialWriter(UUID answerId, int attempt) {
		Instant[] lastSaved = {clock.instant()};
		return text -> {
			Instant now = clock.instant();
			if (!text.isEmpty() && Duration.between(lastSaved[0], now).compareTo(PARTIAL_EVERY) < 0) {
				return;
			}
			lastSaved[0] = now;
			try {
				transactions.executeWithoutResult(tx -> messages.findById(answerId)
						.filter(message -> message.getAttempt() == attempt && message.getStatus() == AiMessage.Status.PENDING)
						.ifPresent(message -> {
							message.setContent(text.strip());
							messages.save(message);
						}));
			} catch (RuntimeException ex) {
				// Only the preview is missing; the finished answer is saved on its own
				log.warn("Could not save a part of answer {}: {}", answerId, ex.getClass().getSimpleName());
			}
		};
	}

	private boolean isCurrent(UUID answerId, int attempt) {
		return messages.findById(answerId)
				.filter(message -> message.getAttempt() == attempt && message.getStatus() == AiMessage.Status.PENDING)
				.isPresent();
	}

	/** Writes the result of one attempt; a later Try again has a new attempt number, and this one is dropped. */
	private void finish(UUID answerId, int attempt, AiMessage.Status status, String content, AiGateway.AiAnswer reply) {
		transactions.executeWithoutResult(tx -> messages.findById(answerId)
				.filter(message -> message.getAttempt() == attempt)
				.ifPresent(message -> {
			message.setStatus(status);
			message.setContent(content);
			message.setModel(reply == null ? null : reply.model());
			message.setInputTokens(reply == null ? null : reply.inputTokens());
			message.setOutputTokens(reply == null ? null : reply.outputTokens());
			messages.save(message);
		}));
	}

	String systemPrompt(Viewer viewer, StudentContext context) {
		String template = viewer.isAdvisor() ? advisorPrompt : studentPrompt;
		return template
				.replace("{student}", context.firstName() != null ? context.firstName() : "the student")
				.replace("{absenceCrit}", context.formula().absenceCrit().stripTrailingZeros().toPlainString())
				.replace("{context}", StudentContextRenderer.render(context));
	}

	/**
	 * The conversation for the model: earlier questions with their answers, oldest first, ending with the question
	 * asked now. A question whose answer failed is left out with it, so roles always alternate.
	 */
	List<AiGateway.Turn> turns(UUID conversationId, UUID answerId) {
		List<AiMessage> newest = messages.findByConversationIdOrderByCreatedAtDesc(conversationId,
				PageRequest.of(0, properties.maxHistoryMessages() + 2, Sort.by(Sort.Direction.DESC, "createdAt")));
		List<AiMessage> ordered = new ArrayList<>(newest);
		ordered.sort(Comparator.comparing(AiMessage::getCreatedAt));
		ordered.removeIf(message -> message.getId().equals(answerId));
		AiMessage question = ordered.isEmpty() ? null : ordered.removeLast();
		List<AiGateway.Turn> turns = new ArrayList<>();
		for (int i = 0; i + 1 < ordered.size(); i++) {
			AiMessage asked = ordered.get(i);
			AiMessage answered = ordered.get(i + 1);
			if (asked.getRole() == AiMessage.Role.USER && answered.getRole() == AiMessage.Role.ASSISTANT
					&& answered.getStatus() == AiMessage.Status.COMPLETE && !answered.getContent().isBlank()) {
				turns.add(new AiGateway.Turn(AiGateway.Role.USER, asked.getContent()));
				turns.add(new AiGateway.Turn(AiGateway.Role.ASSISTANT, answered.getContent()));
			}
		}
		turns.add(new AiGateway.Turn(AiGateway.Role.USER, question != null ? question.getContent() : ""));
		return turns;
	}

	// ---- Starter questions (no AI call) ----

	/** Three or four questions to start with, built from the student's data. */
	public List<String> suggestions(Viewer viewer, UUID studentId) {
		requireChat();
		UUID about = studentFor(viewer, studentId);
		if (viewer.isAdvisor()) {
			return List.of("Summarise this student in 3 lines", "What should I discuss in our next meeting?",
					"Draft a short check-in message to the student", "Which course needs attention first?");
		}
		StudentContext context = contextBuilder.build(about, StudentContext.Audience.STUDENT);
		List<String> questions = new ArrayList<>();
		if (context.risk().level() != null && context.risk().computedAt() != null) {
			questions.add("Why is my risk " + context.risk().level().name().toLowerCase(Locale.ROOT) + "?");
		}
		questions.add("Which course should I focus on this week?");
		context.courses().stream()
				.filter(course -> course.absencePercent() != null)
				.max(Comparator.comparing(CourseStatusResponse::absencePercent))
				.filter(course -> course.absencePercent().compareTo(BigDecimal.ZERO) > 0)
				.ifPresent(course -> questions.add("How close am I to the absence limit in " + course.lesson() + "?"));
		questions.add("What is left in my study plan?");
		return questions;
	}

	// ---- Access ----

	private UUID studentFor(Viewer viewer, UUID studentId) {
		if (!viewer.isAdvisor()) {
			return viewer.userId();
		}
		if (studentId == null) {
			throw new IllegalArgumentException("Choose the student this conversation is about");
		}
		advisorService.checkAdvisee(viewer.userId(), studentId);
		return studentId;
	}

	/** Another user's conversation does not exist for this viewer. */
	private AiConversation owned(Viewer viewer, UUID conversationId) {
		return conversations.findByIdAndOwnerId(conversationId, viewer.userId())
				.orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
	}

	/** An advisor may have been unassigned since the conversation started. */
	private void checkStillAllowed(Viewer viewer, AiConversation conversation) {
		if (viewer.isAdvisor()) {
			advisorService.checkAdvisee(viewer.userId(), conversation.getStudentId());
		}
	}

	private void requireConsent(Viewer viewer) {
		if (!hasConsent(viewer.userId())) {
			throw new AssistantException(HttpStatus.CONFLICT, AssistantException.CONSENT_REQUIRED,
					"Please read and accept the AI notice first");
		}
	}

	private void requireChat() {
		if (!aiProperties.chatOn()) {
			throw new AiUnavailableException();
		}
	}

	/** Only the newest message can be PENDING: a question is refused while one is, and only the newest is retried. */
	private boolean hasPendingAnswer(UUID conversationId) {
		return newest(conversationId).map(this::markLost)
				.filter(message -> message.getStatus() == AiMessage.Status.PENDING).isPresent();
	}

	private Optional<AiMessage> newest(UUID conversationId) {
		return messages.findByConversationIdOrderByCreatedAtDesc(conversationId, PageRequest.of(0, 1)).stream().findFirst();
	}

	/** The answer stored right after a question that was sent twice. */
	private AssistantMessageResponse answerTo(AiMessage question) {
		return messages.findByConversationIdOrderByCreatedAtDesc(question.getConversationId(), PageRequest.of(0, MESSAGES_SHOWN)).stream()
				.filter(message -> message.getRole() == AiMessage.Role.ASSISTANT && message.getCreatedAt().isAfter(question.getCreatedAt()))
				.min(Comparator.comparing(AiMessage::getCreatedAt))
				.map(this::markLost)
				.map(AssistantMessageResponse::from)
				.orElseThrow(() -> new ResourceNotFoundException("No answer to this question"));
	}

	/**
	 * An attempt PENDING for longer than any live answer can take was lost (the server restarted). It is shown as
	 * failed, not saved: a result that still arrives for this attempt may be written.
	 */
	private AiMessage markLost(AiMessage message) {
		if (message.getStatus() == AiMessage.Status.PENDING && message.getUpdatedAt() != null
				&& message.getUpdatedAt().isBefore(clock.instant().minus(LOST_ANSWER_AFTER))) {
			return AiMessage.builder().id(message.getId()).conversationId(message.getConversationId()).role(message.getRole())
					.content(message.getContent()).status(AiMessage.Status.FAILED).model(message.getModel())
					.clientMessageId(message.getClientMessageId()).attempt(message.getAttempt())
					.createdAt(message.getCreatedAt()).updatedAt(message.getUpdatedAt()).build();
		}
		return message;
	}

	private static String title(String question) {
		String oneLine = question.replaceAll("\\s+", " ").strip();
		return oneLine.length() <= TITLE_LENGTH ? oneLine : oneLine.substring(0, TITLE_LENGTH - 1) + "…";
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
