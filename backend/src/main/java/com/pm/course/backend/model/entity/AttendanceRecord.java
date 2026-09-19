package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.AttendanceStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
		name = "attendance_records",
		uniqueConstraints = @UniqueConstraint(name = "uc_attendance_records", columnNames = {"session_id", "enrollment_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttendanceRecord {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "session_id", nullable = false)
	private ClassSession session;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "enrollment_id", nullable = false)
	private Enrollment enrollment;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 16)
	private AttendanceStatus status;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "marked_by", nullable = false)
	private User markedBy;

	@Column(name = "marked_at", nullable = false)
	private Instant markedAt;

}
