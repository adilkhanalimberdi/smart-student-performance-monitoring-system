package com.pm.course.backend.controller;

import com.pm.course.backend.ai.insight.InsightService;
import com.pm.course.backend.dto.response.AdvisorInsightResponse;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.StudentDataService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

/** US18: only the student's own advisor may read or start an insight (403 otherwise, via GlobalExceptionHandler). */
class AdvisorInsightControllerTest {

	private final AdvisorService advisorService = mock(AdvisorService.class);
	private final InsightService insightService = mock(InsightService.class);
	private final AdvisorController controller = new AdvisorController(advisorService, mock(StudentDataService.class), insightService,
			mock(com.pm.course.backend.service.InterventionService.class));
	private final UUID studentId = UUID.randomUUID();
	private final CustomUserDetails otherAdvisor = new CustomUserDetails(User.builder()
			.id(UUID.randomUUID()).username("other").role(UserRole.ADVISOR).isActive(true).build());

	@Test
	void anotherAdvisorCannotReadOrStartTheInsight() {
		doThrow(new AccessDeniedException("This student is not assigned to you"))
				.when(advisorService).checkAdvisee(otherAdvisor.getId(), studentId);

		assertThatThrownBy(() -> controller.getInsight(otherAdvisor, studentId)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> controller.requestInsight(otherAdvisor, studentId)).isInstanceOf(AccessDeniedException.class);
		verifyNoInteractions(insightService);
	}

	@Test
	void startingAnInsightAnswers202WithThePanelState() {
		when(insightService.getInsight(studentId)).thenReturn(new AdvisorInsightResponse(true, true, false, false, null));

		var response = controller.requestInsight(otherAdvisor, studentId);

		assertThat(response.getStatusCode()).isEqualTo(HttpStatus.ACCEPTED);
		verify(insightService).requestInsight(studentId);
		assertThat(response.getBody().data().isGenerating()).isTrue();
	}

}
