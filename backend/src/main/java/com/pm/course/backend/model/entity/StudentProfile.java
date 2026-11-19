package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.RiskLevel;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "student_profiles")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class StudentProfile {

	@Id
	@Column(name = "user_id")
	private UUID userId;

	@OneToOne(fetch = FetchType.LAZY)
	@MapsId
	@JoinColumn(name = "user_id")
	private User user;

	private String faculty;

	private String program;

	@Column(name = "study_year")
	private Integer studyYear;

	@Column(name = "cumulative_gpa", nullable = false, precision = 3, scale = 2)
	private BigDecimal cumulativeGpa;

	@Column(name = "total_credits")
	private Integer totalCredits;

	@Column(name = "total_ects")
	private Integer totalEcts;

	@Column(name = "current_risk_score", nullable = false, precision = 5, scale = 2)
	private BigDecimal currentRiskScore;

	@Enumerated(EnumType.STRING)
	@Column(name = "risk_level", nullable = false, length = 32)
	private RiskLevel riskLevel;

	/**
	 * Last risk calculation, also when the score stayed the same; the calculation time, not the age of the data.
	 * Null until the first calculation.
	 */
	@Column(name = "risk_computed_at")
	private Instant riskComputedAt;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "advisor_id")
	private User advisor;

	@Column(name = "sdu_advisor_name")
	private String sduAdvisorName;

	@Column(name = "grant_type")
	private String grantType;

	@Column(name = "sdu_status")
	private String sduStatus;

	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

}
