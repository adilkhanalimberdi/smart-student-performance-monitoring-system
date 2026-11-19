package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.RiskLevel;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * An AI-written explanation of a student's risk score for their advisor (US18). It explains the stored score and
 * never changes it (D5). History is kept; the newest row is shown.
 */
@Entity
@Table(name = "ai_insights")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class AiInsight {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "student_id", nullable = false)
	private UUID studentId;

	@Column(name = "summary_text", nullable = false, columnDefinition = "TEXT")
	private String summaryText;

	/** The one next step for the advisor. */
	@Column(name = "recommendation_text", nullable = false, columnDefinition = "TEXT")
	private String recommendationText;

	@Column(name = "source_risk_score", nullable = false, precision = 5, scale = 2)
	private BigDecimal sourceRiskScore;

	@Enumerated(EnumType.STRING)
	@Column(name = "source_risk_level", length = 16)
	private RiskLevel sourceRiskLevel;

	/** The profile's {@code risk_computed_at} the insight explains; a different value later means it is outdated. */
	@Column(name = "source_computed_at")
	private Instant sourceComputedAt;

	/** ABSENCE, CURRENT_GRADE or GPA: the part of the score the insight names first. */
	@Column(name = "main_factor", length = 32)
	private String mainFactor;

	@Column(length = 128)
	private String model;

	/** LEVEL_CHANGE or MANUAL. */
	@Column(name = "trigger_type", length = 32)
	private String triggerType;

	@CreatedDate
	@Column(name = "generated_at", nullable = false, updatable = false)
	private Instant generatedAt;

}
