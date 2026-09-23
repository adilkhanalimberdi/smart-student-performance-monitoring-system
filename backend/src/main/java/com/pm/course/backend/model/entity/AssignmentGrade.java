package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
		name = "assignment_grades",
		uniqueConstraints = @UniqueConstraint(name = "uc_assignment_grades", columnNames = {"assignment_id", "enrollment_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssignmentGrade {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "assignment_id", nullable = false)
	private Assignment assignment;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "enrollment_id", nullable = false)
	private Enrollment enrollment;

	@Column(precision = 5, scale = 2)
	private BigDecimal score;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "graded_by", nullable = false)
	private User gradedBy;

	@Column(name = "graded_at")
	private Instant gradedAt;

}
