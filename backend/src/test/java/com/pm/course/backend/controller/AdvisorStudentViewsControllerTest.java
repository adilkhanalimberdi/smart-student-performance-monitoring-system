package com.pm.course.backend.controller;

import com.pm.course.backend.ai.insight.InsightService;
import com.pm.course.backend.model.entity.CustomUserDetails;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.service.AdvisorService;
import com.pm.course.backend.service.InterventionService;
import com.pm.course.backend.service.StudentDataService;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

/** US11: an advisor sees the same course page, schedule and plan, for their own students only. */
class AdvisorStudentViewsControllerTest {

	private final AdvisorService advisorService = mock(AdvisorService.class);
	private final StudentDataService studentDataService = mock(StudentDataService.class);
	private final AdvisorController controller = new AdvisorController(advisorService, studentDataService,
			mock(InsightService.class), mock(InterventionService.class));
	private final UUID studentId = UUID.randomUUID();
	private final CustomUserDetails advisor = new CustomUserDetails(User.builder()
			.id(UUID.randomUUID()).username("advisor").role(UserRole.ADVISOR).isActive(true).build());

	@Test
	void anotherAdvisorsStudentIsRefusedEverywhere() {
		doThrow(new AccessDeniedException("This student is not assigned to you")).when(advisorService).checkAdvisee(advisor.getId(), studentId);

		assertThatThrownBy(() -> controller.getCourseDetail(advisor, studentId, "Physics", 2026, 1)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> controller.getAbsenceLimits(advisor, studentId)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> controller.getSchedule(advisor, studentId)).isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> controller.getCurriculum(advisor, studentId)).isInstanceOf(AccessDeniedException.class);
		verifyNoInteractions(studentDataService);
	}

	@Test
	void anAssignedStudentsCourseComesFromTheSameServiceAsTheStudentsPage() {
		controller.getCourseDetail(advisor, studentId, "Physics", 2026, 1);

		verify(advisorService).checkAdvisee(advisor.getId(), studentId);
		verify(studentDataService).getCourseDetail(studentId, "Physics", 2026, 1);
	}

}
