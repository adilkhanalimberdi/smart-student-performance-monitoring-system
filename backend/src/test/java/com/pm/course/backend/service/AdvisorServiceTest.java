package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.entity.User;
import com.pm.course.backend.model.enums.UserRole;
import com.pm.course.backend.repository.SduConnectionRepository;
import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.impl.AdvisorServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdvisorServiceTest {

	@Mock
	private StudentProfileRepository studentProfileRepository;
	@Mock
	private SduConnectionRepository sduConnectionRepository;

	@InjectMocks
	private AdvisorServiceImpl advisorService;

	@Test
	void checkAdvisee_allowsOnlyTheAssignedAdvisor() {
		User advisor = User.builder().id(UUID.randomUUID()).role(UserRole.ADVISOR).build();
		UUID studentId = UUID.randomUUID();
		when(studentProfileRepository.findById(studentId))
				.thenReturn(Optional.of(StudentProfile.builder().userId(studentId).advisor(advisor).build()));

		assertThatCode(() -> advisorService.checkAdvisee(advisor.getId(), studentId)).doesNotThrowAnyException();
		assertThatThrownBy(() -> advisorService.checkAdvisee(UUID.randomUUID(), studentId))
				.isInstanceOf(AccessDeniedException.class);
	}

	@Test
	void checkAdvisee_unassignedOrUnknownStudent_isDenied() {
		UUID unassigned = UUID.randomUUID();
		when(studentProfileRepository.findById(unassigned))
				.thenReturn(Optional.of(StudentProfile.builder().userId(unassigned).build()));
		when(studentProfileRepository.findById(UUID.fromString("00000000-0000-0000-0000-000000000000")))
				.thenReturn(Optional.empty());

		assertThatThrownBy(() -> advisorService.checkAdvisee(UUID.randomUUID(), unassigned))
				.isInstanceOf(AccessDeniedException.class);
		assertThatThrownBy(() -> advisorService.checkAdvisee(UUID.randomUUID(), UUID.fromString("00000000-0000-0000-0000-000000000000")))
				.isInstanceOf(AccessDeniedException.class);
	}

}
