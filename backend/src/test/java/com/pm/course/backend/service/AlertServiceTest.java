package com.pm.course.backend.service;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.AcademicAlert;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.service.impl.AlertServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AlertServiceTest {

	@Mock AcademicAlertRepository alerts;
	@InjectMocks AlertServiceImpl service;

	final UUID me = UUID.randomUUID();
	final UUID alertId = UUID.randomUUID();

	@Test
	void markRead_marksTheUsersOwnUnreadAlert() {
		AcademicAlert alert = AcademicAlert.builder().id(alertId).userId(me).isRead(false).build();
		when(alerts.findByIdAndUserId(alertId, me)).thenReturn(Optional.of(alert));

		service.markRead(me, alertId);

		assertThat(alert.isRead()).isTrue();
		verify(alerts).save(alert);
	}

	@Test
	void markRead_alreadyRead_savesNothing() {
		when(alerts.findByIdAndUserId(alertId, me)).thenReturn(Optional.of(
				AcademicAlert.builder().id(alertId).userId(me).isRead(true).build()));

		service.markRead(me, alertId);

		verify(alerts, never()).save(any());
	}

	@Test
	void markRead_someoneElsesAlert_isNotFound() {
		when(alerts.findByIdAndUserId(alertId, me)).thenReturn(Optional.empty());

		assertThatThrownBy(() -> service.markRead(me, alertId)).isInstanceOf(ResourceNotFoundException.class);
		verify(alerts, never()).save(any());
	}

	@Test
	void countsAndMarksAllOfTheUsersAlerts() {
		when(alerts.countByUserIdAndIsReadFalse(me)).thenReturn(3L);
		when(alerts.markAllRead(me)).thenReturn(3);

		assertThat(service.unreadCount(me)).isEqualTo(3);
		assertThat(service.markAllRead(me)).isEqualTo(3);
	}

}
