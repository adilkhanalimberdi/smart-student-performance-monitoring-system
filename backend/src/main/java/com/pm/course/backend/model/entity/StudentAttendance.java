package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * SDU course absence percentage. It is the share of missed classes, not an attendance rate.
 */
@Entity
@Table(name = "student_attendance")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentAttendance {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	@Column(nullable = false)
	private int year;

	@Column(nullable = false)
	private int term;

	@Column(nullable = false)
	private String lesson;

	@Column(name = "absence_percent", precision = 5, scale = 2)
	private BigDecimal absencePercent;

	@Column(name = "fetched_at", nullable = false)
	private Instant fetchedAt;

}
