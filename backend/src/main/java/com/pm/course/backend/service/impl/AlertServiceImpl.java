package com.pm.course.backend.service.impl;

import com.pm.course.backend.exception.ResourceNotFoundException;
import com.pm.course.backend.model.entity.AcademicAlert;
import com.pm.course.backend.repository.AcademicAlertRepository;
import com.pm.course.backend.service.AlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AlertServiceImpl implements AlertService {

	private final AcademicAlertRepository academicAlertRepository;

	@Override
	@Transactional(readOnly = true)
	public long unreadCount(UUID userId) {
		return academicAlertRepository.countByUserIdAndIsReadFalse(userId);
	}

	@Override
	@Transactional
	public void markRead(UUID userId, UUID alertId) {
		AcademicAlert alert = academicAlertRepository.findByIdAndUserId(alertId, userId)
				.orElseThrow(() -> new ResourceNotFoundException("Alert not found: " + alertId));
		if (!alert.isRead()) {
			alert.setRead(true);
			academicAlertRepository.save(alert);
		}
	}

	@Override
	@Transactional
	public int markAllRead(UUID userId) {
		return academicAlertRepository.markAllRead(userId);
	}

}
