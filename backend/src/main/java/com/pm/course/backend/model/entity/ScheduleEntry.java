package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "schedule_entries")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleEntry {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	private Integer year;

	private Integer term;

	@Column(name = "course_code", length = 64)
	private String courseCode;

	@Column(name = "course_name")
	private String courseName;

	@Column(length = 64)
	private String section;

	@Column(name = "lesson_type", length = 64)
	private String lessonType;

	@Column(name = "day_of_week", length = 32)
	private String dayOfWeek;

	@Column(name = "start_time", length = 16)
	private String startTime;

	@Column(name = "end_time", length = 16)
	private String endTime;

	@Column(length = 64)
	private String room;

	private String building;

	private String teacher;

	@Column(name = "is_online")
	private Boolean isOnline;

	@Column(name = "fetched_at", nullable = false)
	private Instant fetchedAt;

}
