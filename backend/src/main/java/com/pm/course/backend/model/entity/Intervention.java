package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.Instant;
import java.util.UUID;

/** One advisor action logged for a student (US19): what was done, and later how it ended. */
@Entity
@Table(name = "interventions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class Intervention {

	public enum Status { OPEN, RESOLVED }

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	/** The advisor who wrote it; stays when the student moves to another advisor. */
	@Column(name = "advisor_id", nullable = false)
	private UUID advisorId;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String note;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 16)
	private Status status;

	@Column(columnDefinition = "TEXT")
	private String outcome;

	@CreatedDate
	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	/** When it was resolved: a fact of the record, not an audit time, so the service sets it. */
	@Column(name = "resolved_at")
	private Instant resolvedAt;

	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

}
