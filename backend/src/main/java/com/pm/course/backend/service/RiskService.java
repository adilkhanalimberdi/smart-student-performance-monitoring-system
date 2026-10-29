package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.util.RiskEvaluator;

import java.util.UUID;

public interface RiskService {

	RiskEvaluator.Config loadConfig();

	/**
	 * Recomputes GPA, credits and risk from stored data, records a snapshot only when score or level changes, and raises alerts
	 * when the risk level gets worse.
	 */
	default StudentProfile recalculate(UUID studentId) {
		return recalculate(studentId, true);
	}

	/**
	 * As {@link #recalculate(UUID)}; {@code raiseAlerts = false} when the change comes from the admin's formula settings rather
	 * than from the student's data, so a settings edit does not send every student a "your risk rose" alert.
	 */
	StudentProfile recalculate(UUID studentId, boolean raiseAlerts);

}
