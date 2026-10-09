package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.util.RiskEvaluator;

import java.util.UUID;

public interface RiskService {

	RiskEvaluator.Config loadConfig();

	/**
	 * Recomputes GPA, credits and risk from the stored SDU data, records a snapshot and raises alerts
	 * when the risk level gets worse.
	 */
	StudentProfile recalculate(UUID studentId);

}
