package com.pm.course.backend.model.entity;

import jakarta.persistence.PostPersist;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Tells the rest of the app about every new alert, wherever it is saved, so other channels (Telegram) send the same
 * notifications as the site without each place that raises an alert knowing about them.
 */
@Component
@RequiredArgsConstructor
public class AcademicAlertListener {

	private final ApplicationEventPublisher events;

	@PostPersist
	void published(AcademicAlert alert) {
		events.publishEvent(new AlertCreatedEvent(alert.getUserId(), alert.getTitle(), alert.getMessage()));
	}

}
