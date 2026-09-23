package com.pm.course.backend.model.entity;

import com.pm.course.backend.model.enums.RiskLevel;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(
		name = "enrollments",
		uniqueConstraints = @UniqueConstraint(name = "uc_enrollments", columnNames = {"student_id", "offering_id"})
)
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Enrollment {

	@Id
	@GeneratedValue(strategy = GenerationType.UUID)
	private UUID id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "student_id", nullable = false)
	private User student;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "offering_id", nullable = false)
	private CourseOffering offering;

	@Column(name = "current_score", nullable = false, precision = 5, scale = 2)
	private BigDecimal currentScore;

	@Column(name = "projected_final_score", precision = 5, scale = 2)
	private BigDecimal projectedFinalScore;

	@Column(name = "absence_rate", nullable = false, precision = 5, scale = 2)
	private BigDecimal absenceRate;

	@Enumerated(EnumType.STRING)
	@Column(name = "risk_indicator", nullable = false, length = 32)
	private RiskLevel riskIndicator;

}
