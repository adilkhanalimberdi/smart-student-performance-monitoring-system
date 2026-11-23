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
	/** What the clock says when a message is saved. */
	private Instant now = NOW;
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
				new AiProperties("key", "", "gemini-4-hydrogen", "", true, chatEnabled, null, null, null),
				new AssistantProperties(20, 2500, studentLimit, 150), gateway, contextBuilder, conversations, messages,
				consents, usage, advisorService, transactions, queued::add, Clock.fixed(clockTime, ZoneOffset.UTC));
	}

	@BeforeEach
	@SuppressWarnings("unchecked")
	void setUp() {
		service = newService(true, 40);
		conversation = AiConversation.builder().id(UUID.randomUUID()).ownerId(STUDENT).studentId(STUDENT).title("New conversation").build();
		when(conversations.findByIdAndOwnerId(conversation.getId(), STUDENT)).thenReturn(Optional.of(conversation));
		when(conversations.findByIdAndOwnerId(any(), eq(ADVISOR))).thenReturn(Optional.empty());
		when(consents.existsById(STUDENT)).thenReturn(true);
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

	@Test
	void aQuestionIsStoredAndAnsweredInTheBackground() {
		when(gateway.complete(any())).thenReturn("Absences in Physics drive your risk.");

		AssistantMessageResponse pending = service.ask(student, conversation.getId(), "  Why is my risk medium? ", null);

		assertThat(pending.status()).isEqualTo("PENDING");
		assertThat(conversation.getTitle()).isEqualTo("Why is my risk medium?");
		queued.removeFirst().run();
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.COMPLETE);
		assertThat(answer().getContent()).isEqualTo("Absences in Physics drive your risk.");
	}

	@Test
	void theModelGetsTheStudentDataAndTheConversationButNoIds() {
		when(gateway.complete(any())).thenReturn("First answer", "Second answer");
		service.ask(student, conversation.getId(), "Why is my risk medium?", null);
		queued.removeFirst().run();
		service.ask(student, conversation.getId(), "And what should I do?", null);
		queued.removeFirst().run();

		ArgumentCaptor<AiGateway.AiRequest> request = ArgumentCaptor.forClass(AiGateway.AiRequest.class);
		verify(gateway, times(2)).complete(request.capture());
		AiGateway.AiRequest second = request.getAllValues().get(1);
		assertThat(second.systemPrompt()).contains("Aruzhan").contains("<student_data>").contains("Score: 62 out of 100");
		assertThat(second.userMessage()).contains("Student: Why is my risk medium?").contains("Assistant: First answer")
				.endsWith("And what should I do?");
		assertThat(second.systemPrompt() + second.userMessage()).doesNotContain(STUDENT.toString(), conversation.getId().toString());
	}

	@Test
	void aFailedAnswerCanBeRetried() {
		when(gateway.complete(any())).thenThrow(new AiProviderException("timeout")).thenReturn("Now it works.");
		service.ask(student, conversation.getId(), "Hello?", null);
		queued.removeFirst().run();
		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.FAILED);

		service.retry(student, conversation.getId(), answer().getId());
		queued.removeFirst().run();

		assertThat(answer().getStatus()).isEqualTo(AiMessage.Status.COMPLETE);
		assertThat(stored.stream().filter(m -> m.getRole() == AiMessage.Role.USER)).hasSize(1);
	}

	@Test
	void aRetryAfterARestartIsNotJudgedLostAndALateOldResultIsDropped() {
		when(gateway.complete(any())).thenReturn("Late answer of the lost attempt", "Answer of the retry");
		service.ask(student, conversation.getId(), "Hello?", null);
		Runnable lostAttempt = queued.removeFirst();
		service = newService(true, 40, NOW.plus(Duration.ofMinutes(11)));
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
		when(gateway.complete(any())).thenThrow(new AiProviderException("timeout")).thenReturn("ok");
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
		when(gateway.complete(any())).thenReturn("ok");
		service.ask(student, conversation.getId(), "First", null);
		queued.removeFirst().run();
		stored.clear();

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Second", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.LIMIT_REACHED));
	}

	@Test
	void clearingConversationsDeletesOnlyTheUsersOwnAndKeepsTheLimit() {
		service = newService(true, 1);
		when(gateway.complete(any())).thenReturn("ok");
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
		when(consents.existsById(STUDENT)).thenReturn(false);

		assertThatThrownBy(() -> service.ask(student, conversation.getId(), "Hi", null))
				.isInstanceOfSatisfying(AssistantException.class, ex -> assertThat(ex.getCode()).isEqualTo(AssistantException.CONSENT_REQUIRED));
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
		when(gateway.complete(any())).thenReturn("ok");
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
