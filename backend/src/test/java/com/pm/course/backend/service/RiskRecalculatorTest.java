package com.pm.course.backend.service;

import com.pm.course.backend.repository.StudentProfileRepository;
import com.pm.course.backend.service.impl.RiskRecalculator;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RiskRecalculatorTest {

	@Mock RiskService riskService;
	@Mock StudentProfileRepository profiles;
	@InjectMocks RiskRecalculator recalculator;

	@Test
	void recalculatesEveryComputedStudent_withoutAlerts_andSkipsOneThatFails() {
		UUID first = UUID.randomUUID();
		UUID broken = UUID.randomUUID();
		UUID last = UUID.randomUUID();
		when(profiles.findUserIdsWithRiskLevel()).thenReturn(List.of(first, broken, last));
		when(riskService.recalculate(any(UUID.class), eq(false))).thenAnswer(invocation -> {
			if (broken.equals(invocation.getArgument(0))) {
				throw new IllegalStateException("bad data");
			}
			return null;
		});

		int done = recalculator.recalculateAfterConfigChange();

		assertThat(done).isEqualTo(2);
		verify(riskService).recalculate(first, false);
		verify(riskService).recalculate(last, false);
		verify(riskService, never()).recalculate(any(UUID.class));
	}

	@Test
	void noComputedStudents_recalculatesNothing() {
		when(profiles.findUserIdsWithRiskLevel()).thenReturn(List.of());

		assertThat(recalculator.recalculateAfterConfigChange()).isZero();
		verifyNoInteractions(riskService);
	}

}
