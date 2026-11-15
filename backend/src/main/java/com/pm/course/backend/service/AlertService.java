package com.pm.course.backend.service;

import java.util.UUID;

/**
 * Read state of the signed-in user's own alerts (students and advisors).
 */
public interface AlertService {

	long unreadCount(UUID userId);

	/**
	 * Marks one of the user's alerts read; another user's alert is reported as not found.
	 */
	void markRead(UUID userId, UUID alertId);

	/**
	 * @return how many alerts were unread
	 */
	int markAllRead(UUID userId);

}
