package com.pm.course.backend.service.event;

import com.pm.course.backend.model.enums.RiskLevel;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * A student's risk level went up or down in a recalculation that may raise alerts (a sync or the demo simulator,
 * not an admin's formula change). Published inside the recalculation's transaction; listeners act after commit.
 */
public record RiskLevelChangedEvent(UUID studentId, RiskLevel previous, RiskLevel current, BigDecimal score) {}
