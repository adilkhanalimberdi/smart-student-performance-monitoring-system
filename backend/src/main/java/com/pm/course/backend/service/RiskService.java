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
	StudentProfile recalculate(UUID studentId);

}
