package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "curriculum_courses")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CurriculumCourse {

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

	/**
	 * False can also mean the course is still ahead, not that it was failed.
	 */
	private Boolean passed;

	@Column(name = "course_type", length = 64)
	private String courseType;

	@Column(name = "elective_group")
	private String electiveGroup;

	@Column(name = "theory_hours")
	private Integer theoryHours;

	@Column(name = "practice_hours")
	private Integer practiceHours;

	@Column(length = 1024)
	private String requisites;

	@Column(length = 64)
	private String status;

	@Column(name = "fetched_at", nullable = false)
	private Instant fetchedAt;

}
