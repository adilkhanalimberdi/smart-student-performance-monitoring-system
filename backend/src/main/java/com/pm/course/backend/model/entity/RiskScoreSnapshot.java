package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.RiskLevel;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "risk_score_snapshots")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RiskScoreSnapshot {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "user_id", nullable = false)
	private UUID userId;

	@Column(nullable = false, precision = 5, scale = 2)
	private BigDecimal score;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 32)
	private RiskLevel level;

	@Column(name = "computed_at", nullable = false)
	private Instant computedAt;

}
