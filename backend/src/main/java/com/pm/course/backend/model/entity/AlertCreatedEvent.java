package com.pm.course.backend.model.entity;

import java.util.UUID;

/** An alert was saved for {@code userId}; published by {@link AcademicAlertListener}. */
public record AlertCreatedEvent(UUID userId, String title, String message) {
}
