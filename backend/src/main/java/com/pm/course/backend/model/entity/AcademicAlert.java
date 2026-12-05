package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "academic_alerts")
@EntityListeners(AcademicAlertListener.class)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AcademicAlert {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	/**
	 * The recipient of the alert.
	 */
	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(name = "related_student_id")
	private UUID relatedStudentId;

	@Column(nullable = false)
	private String title;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String message;

	@Column(name = "alert_type", nullable = false, length = 32)
	private String alertType;

	@Column(nullable = false, length = 16)
	private String severity;

	@Column(name = "is_read", nullable = false)
	private boolean isRead;

	@Column(name = "created_at", nullable = false)
	private Instant createdAt;

	/**
	 * Identifies a one-time event per recipient (e.g. an absence cutoff crossed in one course and term); null for
	 * alerts that may repeat.
	 */
	@Column(name = "dedupe_key", length = 128)
	private String dedupeKey;

}
