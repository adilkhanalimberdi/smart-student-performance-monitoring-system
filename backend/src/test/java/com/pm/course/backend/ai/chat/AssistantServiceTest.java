package com.pm.course.backend.ai.chat;

import com.pm.course.backend.ai.AiGateway;
import com.pm.course.backend.ai.AiProperties;
import com.pm.course.backend.ai.chat.AssistantService.Viewer;
import com.pm.course.backend.ai.context.StudentContext;
import com.pm.course.backend.ai.context.StudentContextBuilder;
import com.pm.course.backend.dto.response.AssistantMessageResponse;
import com.pm.course.backend.exception.AiProviderException;
import com.pm.course.backend.exception.AiUnavailableException;
import com.pm.course.backend.exception.AssistantException;
import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.AiConsent;
import com.pm.course.backend.model.entity.AiConversation;
import com.pm.course.backend.model.entity.AiDailyUsage;
import com.pm.course.backend.model.entity.AiMessage;
import com.pm.course.backend.model.enums.RiskLevel;
import com.pm.course.backend.repository.AiConsentRepository;
import com.pm.course.backend.repository.AiDailyUsageRepository;
import com.pm.course.backend.repository.AiConversationRepository;
import com.pm.course.backend.repository.AiMessageRepository;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.util.RiskEvaluator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** AI_ASSISTANT section 3.8 with the model mocked and the message table kept in memory. */
class AssistantServiceTest {

	private static final UUID STUDENT = UUID.randomUUID();
	private static final UUID ADVISOR = UUID.randomUUID();
	private static final Instant NOW = Instant.parse("2026-11-20T10:00:00Z");

	private final AiGateway gateway = mock(AiGateway.class);
	private final StudentContextBuilder contextBuilder = mock(StudentContextBuilder.class);
	private final AiConversationRepository conversations = mock(AiConversationRepository.class);
	private final AiMessageRepository messages = mock(AiMessageRepository.class);
	private final AiConsentRepository consents = mock(AiConsentRepository.class);
	private final AiDailyUsageRepository usage = mock(AiDailyUsageRepository.class);
	private final Map<AiDailyUsage.Key, AiDailyUsage> usageRows = new HashMap<>();
	private final AdvisorService advisorService = mock(AdvisorService.class);
	private final TransactionTemplate transactions = mock(TransactionTemplate.class);
	private final List<AiMessage> stored = new ArrayList<>();
	private final List<Runnable> queued = new ArrayList<>();
	private Instant now = NOW;
	/** Says whatever the test set, so time can pass within one answer. */
	private final Clock clock = new Clock() {
		@Override
		public java.time.ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return Clock.fixed(now, zone);
		}

		@Override
		public Instant instant() {
			return now;
		}
	};

	private void tick(Duration duration) {
		now = now.plus(duration);
	}
	private AssistantService service;
	private AiConversation conversation;
	private final Viewer student = new Viewer(STUDENT, false);
	private final Viewer advisor = new Viewer(ADVISOR, true);

	private AssistantService newService(boolean chatEnabled, int studentLimit) {
		return newService(chatEnabled, studentLimit, NOW);
	}

	private AssistantService newService(boolean chatEnabled, int studentLimit, Instant clockTime) {
		now = clockTime;
		return new AssistantService(
				new AiProperties("key", "", "gemini-4-hydrogen", "", true, chatEnabled, null, null, null, null, null),
				new AssistantProperties(20, 2500, studentLimit, 150, 500), gateway, contextBuilder, conversations, messages,
				consents, usage, advisorService, transactions, queued::add, clock);
	}

	@BeforeEach
	@SuppressWarnings("unchecked")
	void setUp() {
		service = newService(true, 40);
		conversation = AiConversation.builder().id(UUID.randomUUID()).ownerId(STUDENT).studentId(STUDENT).title("New conversation").build();
		when(conversations.findByIdAndOwnerId(conversation.getId(), STUDENT)).thenReturn(Optional.of(conversation));
		when(conversations.findByIdAndOwnerId(any(), eq(ADVISOR))).thenReturn(Optional.empty());
		when(consents.findById(STUDENT)).thenReturn(Optional.of(AiConsent.builder().userId(STUDENT).noticeVersion(2).providers("GEMINI").build()));
		when(transactions.execute(any())).thenAnswer(call -> ((TransactionCallback<Object>) call.getArgument(0)).doInTransaction(mock(TransactionStatus.class)));
		doAnswer(call -> {
			((Consumer<TransactionStatus>) call.getArgument(0)).accept(mock(TransactionStatus.class));
			return null;
		}).when(transactions).executeWithoutResult(any());
		when(messages.save(any(AiMessage.class))).thenAnswer(call -> {
			AiMessage message = call.getArgument(0);
			if (message.getId() == null) {
				message.setId(UUID.randomUUID());
				message.setCreatedAt(NOW.plusMillis(stored.size()));
				stored.add(message);
			} else {
				// Like JPA's merge: a saved copy replaces the stored row
				stored.replaceAll(row -> row.getId().equals(message.getId()) ? message : row);
			}
			message.setUpdatedAt(now);
			return message;
		});
		when(messages.findById(any())).thenAnswer(call -> stored.stream().filter(m -> m.getId().equals(call.getArgument(0))).findFirst());
		when(messages.findByIdAndConversationId(any(), any())).thenAnswer(call -> stored.stream().filter(m -> m.getId().equals(call.getArgument(0))).findFirst());
		when(messages.findByConversationIdOrderByCreatedAtDesc(any(), any(Pageable.class))).thenAnswer(call -> {
			Pageable pageable = call.getArgument(1);
			return stored.stream().sorted(Comparator.comparing(AiMessage::getCreatedAt).reversed()).limit(pageable.getPageSize()).toList();
		});
		when(messages.findByConversationIdAndClientMessageId(any(), any())).thenAnswer(call -> stored.stream()
				.filter(m -> call.getArgument(1).equals(m.getClientMessageId())).findFirst());
		when(usage.findById(any())).thenAnswer(call -> Optional.ofNullable(usageRows.get(call.<AiDailyUsage.Key>getArgument(0))));
		when(usage.save(any())).thenAnswer(call -> {
			AiDailyUsage row = call.getArgument(0);
			usageRows.put(row.getId(), row);
			return row;
		});
		when(contextBuilder.build(eq(STUDENT), any())).thenReturn(context());
	}

	private static StudentContext context() {
		return new StudentContext(StudentContext.Audience.STUDENT, LocalDate.of(2026, 11, 20), "Aruzhan", "CS", null, 2, null,
				new StudentContext.Freshness(true, NOW, List.of(), true),
				new StudentContext.Risk(new BigDecimal("62"), RiskLevel.MEDIUM, NOW, List.of(), List.of()),
				RiskEvaluator.Config.defaults(), null, List.of(), new StudentContext.Record(null, null, null),
				List.of(), List.of(), List.of(), List.of(), List.of());
	}

	private AiMessage answer() {
		return stored.stream().filter(m -> m.getRole() == AiMessage.Role.ASSISTANT).reduce((first, second) -> second).orElseThrow();
	}

	private static AiGateway.AiAnswer answer(String text) {
		return new AiGateway.AiAnswer(text, "claude-opus-5-5", 10, 5);
	}

	@Test
	void aQuestionIsStoredAndAnsweredInTheBackground() {
		when(gateway.complete(any(), any())).thenReturn(answer("Absences in Physics drive your risk."));

		AssistantMessageResponse pending = service.ask(student, conversation.getId(), "  Why is my risk medium? ", null);

		assertThat(pending.status()).isEqualTo("PENDING");
		assertThat(conversation.getTitle()).isEqualTo("Why is my risk medium?");
		queued.removeFirst().run();
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.COMPLETE);
		assertThat(answer().getContent()).isEqualTo("Absences in Physics drive your risk.");
	}

	@Test
	void theModelGetsTheStudentDataAndTheConversationButNoIds() {
		when(gateway.complete(any(), any())).thenReturn(answer("First answer"), answer("Second answer"));
		service.ask(student, conversation.getId(), "Why is my risk medium?", null);
		queued.removeFirst().run();
		service.ask(student, conversation.getId(), "And what should I do?", null);
		queued.removeFirst().run();

		ArgumentCaptor<AiGateway.AiRequest> request = ArgumentCaptor.forClass(AiGateway.AiRequest.class);
		verify(gateway, times(2)).complete(request.capture(), any());
		AiGateway.AiRequest second = request.getAllValues().get(1);
		assertThat(second.systemPrompt()).contains("Aruzhan").contains("<student_data>").contains("Score: 62 out of 100");
		assertThat(second.turns()).containsExactly(
				new AiGateway.Turn(AiGateway.Role.USER, "Why is my risk medium?"),
				new AiGateway.Turn(AiGateway.Role.ASSISTANT, "First answer"),
				new AiGateway.Turn(AiGateway.Role.USER, "And what should I do?"));
		assertThat(second.systemPrompt() + second.turns()).doesNotContain(STUDENT.toString(), conversation.getId().toString());
	}

	@Test
	void aFailedAnswerCanBeRetried() {
		when(gateway.complete(any(), any())).thenThrow(new AiProviderException("timeout")).thenReturn(answer("Now it works."));
		service.ask(student, conversation.getId(), "Hello?", null);
		queued.removeFirst().run();
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.FAILED);

		service.retry(student, conversation.getId(), answer().getId());
		queued.removeFirst().run();

		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.COMPLETE);
		assertThat(stored.stream().filter(m -> m.getRole() == AiMessage.Role.USER)).hasSize(1);
	}

	@Test
	void aRetryAfterARestartIsNotJudgedLostAndTheOldAttemptIsSkipped() {
		when(gateway.complete(any(), any())).thenReturn(answer("Answer of the retry"));
		service.ask(student, conversation.getId(), "Hello?", null);
		Runnable lostAttempt = queued.removeFirst();
		service = newService(true, 40, NOW.plus(Duration.ofMinutes(31)));
		assertThat(service.getMessages(student, conversation.getId()).getLast().status()).isEqualTo("FAILED");

		service.retry(student, conversation.getId(), answer().getId());

		assertThat(service.getMessages(student, conversation.getId()).getLast().status()).isEqualTo("PENDING");
		lostAttempt.run();
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.PENDING);
		queued.removeFirst().run();
		assertThat(answer().getContent()).isEqualTo("Answer of the retry");
	}

	@Test
	void onlyTheNewestAnswerCanBeRetried() {
		when(gateway.complete(any(), any())).thenThrow(new AiProviderException("timeout")).thenReturn(answer("ok"));
		service.ask(student, conversation.getId(), "First", null);
		queued.removeFirst().run();
		UUID firstAnswer = answer().getId();
		service.ask(student, conversation.getId(), "Second", null);
		queued.removeFirst().run();

		assertThatThrownBy(() -> service.retry(student, conversation.getId(), firstAnswer)).isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void deletingConversationsDoesNotGiveQuestionsBack() {
		service = newService(true, 1);
		when(gateway.complete(any(), any())).thenReturn(answer("ok"));
		service.ask(student, conversation.getId(), "First", null);
		queued.removeFirst().run();
		stored.clear();

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Second", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
	}

	@Test
	void clearingConversationsDeletesOnlyTheUsersOwnAndKeepsTheLimit() {
		service = newService(true, 1);
		when(gateway.complete(any(), any())).thenReturn(answer("ok"));
		when(conversations.deleteAllByOwnerId(STUDENT)).thenReturn(3);
		service.ask(student, conversation.getId(), "First", null);
		queued.removeFirst().run();

		assertThat(service.deleteAllConversations(STUDENT)).isEqualTo(3);
		verify(conversations).deleteAllByOwnerId(STUDENT);
		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Second", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
	}

	@Test
	void anotherUsersConversationDoesNotExist() {
		assertThatThrownBy(() -> service.ask(advisor, conversation.getId(), "Hi", null)).isInstanceOf(ResourceNotFoundException.class);
		assertThatThrownBy(() -> service.getMessages(advisor, conversation.getId())).isInstanceOf(ResourceNotFoundException.class);
	}

	@Test
	void anAdvisorWhoIsNoLongerAssignedCannotAskMore() {
		AiConversation advisorChat = AiConversation.builder().id(UUID.randomUUID()).ownerId(ADVISOR).studentId(STUDENT).title("t").build();
		when(conversations.findByIdAndOwnerId(advisorChat.getId(), ADVISOR)).thenReturn(Optional.of(advisorChat));
		doThrow(new AccessDeniedException("not assigned")).when(advisorService).checkAdvisee(ADVISOR, STUDENT);

		assertThatThrownBy(() -> service.ask(advisor, advisorChat.getId(), "Summarise", null)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> service.createConversation(advisor, STUDENT)).isInstanceOf(AccessDeniedException.class);
		verifyNoInteractions(gateway);
	}

	@Test
	void aStudentAlwaysTalksAboutThemselves() {
		when(conversations.save(any())).thenAnswer(call -> call.getArgument(0));

		var created = service.createConversation(student, UUID.randomUUID());

		assertThat(created.studentId()).isEqualTo(STUDENT);
	}

	@Test
	void theNoticeMustBeAcceptedFirst() {
		when(consents.findById(STUDENT)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.CONSENT_REQUIRED));
	}

	@Test
	void aChangedNoticeIsAcceptedAgain() {
		AiConsent old = AiConsent.builder().userId(STUDENT).noticeVersion(1).providers("").build();
		when(consents.findById(STUDENT)).thenReturn(Optional.of(old));
		assertThat(service.hasConsent(STUDENT)).isFalse();

		service.consent(STUDENT);

		verify(consents).save(old);
		assertThat(service.hasConsent(STUDENT)).isTrue();
	}

	@Test
	void theAnswerCanBeReadWhileItIsWritten() {
		List<String> read = new ArrayList<>();
		when(gateway.complete(any(), any())).thenAnswer(call -> {
			Consumer<String> onText = call.getArgument(1);
			tick(Duration.ofMillis(500));
			onText.accept("Absences");
			read.add(answer().getStatus() + ":" + answer().getContent());
			onText.accept("Absences in");
			read.add("too soon:" + answer().getContent());
			tick(Duration.ofMillis(500));
			onText.accept("Absences in Physics");
			read.add(answer().getStatus() + ":" + answer().getContent());
			onText.accept("");
			read.add("another provider starts:" + answer().getContent());
			return answer("Absences in Physics.");
		});
		service.ask(student, conversation.getId(), "Why?", null);

		queued.removeFirst().run();

		assertThat(read).containsExactly("PENDING:Absences", "too soon:Absences", "PENDING:Absences in Physics", "another provider starts:");
		assertThat(answer().getContent()).isEqualTo("Absences in Physics.");
		assertThat(answer().getInputTokens()).isEqualTo(10);
		assertThat(answer().getOutputTokens()).isEqualTo(5);
	}

	@Test
	void aPreviewThatCannotBeSavedDoesNotLoseTheAnswer() {
		when(gateway.complete(any(), any())).thenAnswer(call -> {
			doThrow(new IllegalStateException("no connection")).doAnswer(tx -> {
				((Consumer<TransactionStatus>) tx.getArgument(0)).accept(mock(TransactionStatus.class));
				return null;
			}).when(transactions).executeWithoutResult(any());
			call.<Consumer<String>>getArgument(1).accept("");
			return answer("The whole answer");
		});
		service.ask(student, conversation.getId(), "Why?", null);

		queued.removeFirst().run();

		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.COMPLETE);
	}

	@Test
	void anAttemptAskedAgainWhileItWaitedIsNotPaidForTwice() {
		when(gateway.complete(any(), any())).thenReturn(answer("Answer"));
		service.ask(student, conversation.getId(), "Hello?", null);
		Runnable waiting = queued.removeFirst();
		answer().setAttempt(2);

		waiting.run();

		verifyNoInteractions(gateway);
	}

	@Test
	void aResultThatArrivesAfterTryAgainIsDropped() {
		when(gateway.complete(any(), any())).thenAnswer(call -> {
			answer().setAttempt(2);
			return answer("Late answer of the first attempt");
		});
		service.ask(student, conversation.getId(), "Hello?", null);

		queued.removeFirst().run();

		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.PENDING);
		assertThat(answer().getContent()).isEmpty();
	}

	@Test
	void aFullQueueDoesNotUseUpTheDailyLimit() {
		service = new AssistantService(
				new AiProperties("key", "", "gemini-4-hydrogen", "", true, true, null, null, null, null, null),
				new AssistantProperties(20, 2500, 1, 150, 500), gateway, contextBuilder, conversations, messages, consents, usage,
				advisorService, transactions, task -> { throw new org.springframework.core.task.TaskRejectedException("full"); }, clock);

		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null))
					.isInstanceOf(com.pm.course.backend.exception.AiBusyException.class);
		}
	}

	@Test
	void aRetryNeedsTheCurrentNoticeToo() {
		when(consents.findById(STUDENT)).thenReturn(Optional.of(AiConsent.builder().userId(STUDENT).noticeVersion(1).providers("").build()));

		assertThatThrownBy(() -> service.retry(student, conversation.getId(), UUID.randomUUID()))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.CONSENT_REQUIRED));
	}

	@Test
	void aRetryCountsTowardsTheDailyLimit() {
		service = newService(true, 1);
		when(gateway.complete(any(), any())).thenThrow(new AiProviderException("timeout"));
		service.ask(student, conversation.getId(), "Hello?", null);
		queued.removeFirst().run();

		assertThatThrownBy(() -> service.retry(student, conversation.getId(), answer().getId()))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.FAILED);
	}

	@Test
	void theWholeSystemHasADailyCap() {
		when(usage.sumQuestionsOn(any())).thenReturn(500L);

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
		verifyNoInteractions(gateway);
	}

	@Test
	void aServiceAddedLaterIsAskedAboutAgain() {
		assertThat(service.hasConsent(STUDENT)).as("accepted while only Gemini answered").isTrue();

		service = new AssistantService(
				new AiProperties("key", "", "gemini-4-hydrogen", "", true, true, null, null, null, null,
						new AiProperties.Claude("claude-key", "", "", "", null, null, "")),
				new AssistantProperties(20, 2500, 40, 150, 500), gateway, contextBuilder, conversations, messages, consents, usage,
				advisorService, transactions, queued::add, clock);

		assertThat(service.hasConsent(STUDENT)).isFalse();
		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.CONSENT_REQUIRED));
		service.consent(STUDENT);
		assertThat(service.hasConsent(STUDENT)).isTrue();
	}

	@Test
	void oneQuestionAtATimePerConversation() {
		service.ask(student, conversation.getId(), "First", null);

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Second", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.CONVERSATION_BUSY));
	}

	@Test
	void theDailyLimitStopsFurtherQuestions() {
		service = newService(true, 1);
		when(gateway.complete(any(), any())).thenReturn(answer("ok"));
		service.ask(student, conversation.getId(), "First", null);
		queued.removeFirst().run();

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Second", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
	}

	@Test
	void aRepeatedRequestStoresTheQuestionOnce() {
		UUID clientId = UUID.randomUUID();
		service.ask(student, conversation.getId(), "Hello", clientId);

		service.ask(student, conversation.getId(), "Hello", clientId);

		assertThat(stored.stream().filter(m -> m.getRole() == AiMessage.Role.USER)).hasSize(1);
		assertThat(queued).hasSize(1);
	}

	@Test
	void withTheChatOffNothingIsSent() {
		service = newService(false, 40);

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null)).isInstanceOf(AiUnavailableException.class);
		verifyNoInteractions(gateway);
	}

	@Test
	void starterQuestionsComeFromTheStudentsData() {
		assertThat(service.suggestions(student, null)).first().isEqualTo("Why is my risk medium?");
		assertThat(service.suggestions(advisor, STUDENT)).hasSize(4);
	}

}
