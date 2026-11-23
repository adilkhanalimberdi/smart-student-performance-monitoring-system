package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.InterventionResponse;
import com.pm.course.backend.model.entity.Intervention;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.InterventionRepository;
import com.pm.course.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** US19 QA 1-3: saved as open, resolved with an outcome and a date, another advisor refused. */
class InterventionServiceTest {

	private static final UUID ADVISOR = UUID.randomUUID();
	private static final UUID OTHER_ADVISOR = UUID.randomUUID();
	private static final UUID STUDENT = UUID.randomUUID();

	private final InterventionRepository interventions = mock(InterventionRepository.class);
	private final UserRepository users = mock(UserRepository.class);
	private final AdvisorService advisorService = mock(AdvisorService.class);
	private final InterventionService service = new InterventionService(interventions, users, advisorService);

	@BeforeEach
	void setUp() {
		when(interventions.save(any())).thenAnswer(call -> call.getArgument(0));
		when(users.findAllById(any())).thenReturn(List.of(
				User.builder().id(STUDENT).fullName("Aruzhan").role(UserRole.STUDENT).build(),
				User.builder().id(ADVISOR).fullName("Aliya Advisor").role(UserRole.ADVISOR).build()));
		doThrow(new AccessDeniedException("not assigned")).when(advisorService).checkAdvisee(OTHER_ADVISOR, STUDENT);
	}

	@Test
	void aNoteIsSavedAsOpenWithNames() {
		InterventionResponse saved = service.create(ADVISOR, STUDENT, "  Met about Physics absences  ");

		assertThat(saved.status()).isEqualTo("OPEN");
		assertThat(saved.note()).isEqualTo("Met about Physics absences");
		assertThat(saved.studentName()).isEqualTo("Aruzhan");
		assertThat(saved.advisorName()).isEqualTo("Aliya Advisor");
	}

	@Test
	void resolvingRecordsTheOutcomeAndDateOnce() {
		Intervention open = Intervention.builder().id(UUID.randomUUID()).studentId(STUDENT).advisorId(ADVISOR)
				.note("Call").status(Intervention.Status.OPEN).build();
		when(interventions.findById(open.getId())).thenReturn(Optional.of(open));

		InterventionResponse resolved = service.resolve(ADVISOR, open.getId(), "Attends again");

		assertThat(resolved.status()).isEqualTo("RESOLVED");
		assertThat(resolved.outcome()).isEqualTo("Attends again");
		assertThat(resolved.resolvedAt()).isNotNull();
		assertThatThrownBy(() -> service.resolve(ADVISOR, open.getId(), "Again")).isInstanceOf(IllegalStateException.class);
	}

	@Test
	void anotherAdvisorCanNeitherReadNorWrite() {
		Intervention open = Intervention.builder().id(UUID.randomUUID()).studentId(STUDENT).advisorId(ADVISOR)
				.note("Call").status(Intervention.Status.OPEN).build();
		when(interventions.findById(open.getId())).thenReturn(Optional.of(open));

		assertThatThrownBy(() -> service.create(OTHER_ADVISOR, STUDENT, "x")).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> service.listForStudent(OTHER_ADVISOR, STUDENT, 0, 20)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> service.resolve(OTHER_ADVISOR, open.getId(), "x")).isInstanceOf(AccessDeniedException.class);
		verify(interventions, never()).save(any());
	}

	@Test
	void theStudentsListIsOpenFirstThenNewest() {
		when(interventions.findByStudentId(eq(STUDENT), any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));

		service.listForStudent(ADVISOR, STUDENT, 0, 20);

		verify(interventions).findByStudentId(eq(STUDENT), argThat((Pageable p) ->
				p.getSort().getOrderFor("status").isAscending() && p.getSort().getOrderFor("createdAt").isDescending()));
	}

}
