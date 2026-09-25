package com.pm.course.backend.model.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "risk_thresholds")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class RiskThreshold {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@Column(name = "metric_key", nullable = false, length = 64)
	private String metricKey;

	@Column(nullable = false, precision = 5, scale = 2)
	private BigDecimal weight;

	@Column(name = "warn_value", nullable = false, precision = 5, scale = 2)
	private BigDecimal warnValue;

	@Column(name = "crit_value", nullable = false, precision = 5, scale = 2)
	private BigDecimal critValue;

	@LastModifiedDate
	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "updated_by", nullable = false)
	private User updatedBy;

}
