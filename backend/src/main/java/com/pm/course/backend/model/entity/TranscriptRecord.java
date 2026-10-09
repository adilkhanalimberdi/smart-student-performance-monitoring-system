package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "transcript_records")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TranscriptRecord {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	private Integer semester;

	@Column(name = "course_code", nullable = false, length = 64)
	private String courseCode;

	@Column(name = "course_name")
	private String courseName;

	@Column(precision = 5, scale = 2)
	private BigDecimal credits;

	@Column(precision = 5, scale = 2)
	private BigDecimal ects;

	@Column(length = 32)
	private String grade;

	@Column(name = "grade_percent", precision = 6, scale = 2)
	private BigDecimal gradePercent;

	@Column(name = "letter_grade", length = 8)
	private String letterGrade;

	@Column(name = "grade_point", precision = 4, scale = 2)
	private BigDecimal gradePoint;

	@Column(name = "traditional_grade", length = 64)
	private String traditionalGrade;

	@Column(name = "fetched_at", nullable = false)
	private Instant fetchedAt;

}
