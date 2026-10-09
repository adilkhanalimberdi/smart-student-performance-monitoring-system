package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "student_grades")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentGrade {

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

	@Column(precision = 6, scale = 2)
	private BigDecimal grade;

	@Column(name = "letter_grade", length = 8)
	private String letterGrade;

	@Column(precision = 5, scale = 2)
	private BigDecimal credits;

	@Column(precision = 5, scale = 2)
	private BigDecimal ects;

	@Column(name = "pf_grade", length = 32)
	private String pfGrade;

	@Column(name = "fin_grade", precision = 6, scale = 2)
	private BigDecimal finGrade;

	@Column(name = "fetched_at", nullable = false)
	private Instant fetchedAt;

}
