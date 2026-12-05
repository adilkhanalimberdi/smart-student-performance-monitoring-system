package com.pm.course.backend.service;

import java.util.UUID;

public interface StudentDataDeletionService {

	/**
	 * Deletes the student's account and everything SSPMS holds about them (US4, D19): the SDU token (revoked at SDU
	 * first), synced data, risk history, alerts, AI conversations and insights, and their advisors' follow-ups.
	 * A later SDU sign-in starts a new, empty account.
	 */
	void deleteAccount(UUID studentId);

}
