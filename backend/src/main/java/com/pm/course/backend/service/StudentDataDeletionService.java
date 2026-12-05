package com.pm.course.backend.service;

import java.util.UUID;

public interface StudentDataDeletionService {

	/**
	 * Deletes the student's account and everything SSPMS holds about them (US4, D19): synced data, risk history,
	 * alerts, AI conversations and insights, their advisors' follow-ups and the SDU token, which is then revoked at
	 * SDU in the background.
	 * A later SDU sign-in starts a new, empty account.
	 */
	void deleteAccount(UUID studentId);

}
