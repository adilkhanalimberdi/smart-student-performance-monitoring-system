package com.pm.course.backend.service;

import com.pm.course.backend.dto.response.*;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.UUID;

/**
 * Read access to a student's synced SDU data. Callers are responsible for checking who may see which student.
 */
public interface StudentDataService {

	StudentDashboardResponse getDashboard(UUID studentId);

	List<PeriodResponse> getPeriods(UUID studentId);

	DatasetResponse<GradeResponse> getGrades(UUID studentId, Integer year, Integer term);

	DatasetResponse<AbsenceResponse> getAbsences(UUID studentId, Integer year, Integer term);

	DatasetResponse<ScheduleEntryResponse> getSchedule(UUID studentId);

	DatasetResponse<TranscriptRecordResponse> getTranscript(UUID studentId);

	DatasetResponse<CurriculumCourseResponse> getCurriculum(UUID studentId);

	AbsenceLimitResponse getAbsenceLimits(UUID studentId);

	CourseDetailResponse getCourseDetail(UUID studentId, String lesson, Integer year, Integer term);

	SduStatusResponse getSduStatus(UUID studentId);

	/** The newest alerts of a user (dashboard, AI context). */
	List<AlertResponse> getAlerts(UUID userId);

	/** One page of a user's alerts, newest first; {@code isRead} false keeps the unread ones, null keeps all (US17). */
	Page<AlertResponse> getAlertPage(UUID userId, Boolean isRead, int page, int size);

}
