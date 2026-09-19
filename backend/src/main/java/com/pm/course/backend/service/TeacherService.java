package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.CreateAssignmentRequest;
import com.pm.course.backend.dto.request.MarkAttendanceRequest;
import com.pm.course.backend.dto.request.SubmitGradesRequest;
import com.pm.course.backend.dto.response.*;

import java.util.List;
import java.util.UUID;

public interface TeacherService {

	List<TeacherOfferingSummaryResponse> getTeacherOfferings(String teacherUsername);

	TeacherOfferingDetailResponse getOfferingDetail(UUID offeringId, String teacherUsername);

	TeacherAssignmentResponse createAssignment(UUID offeringId, CreateAssignmentRequest request, String teacherUsername);

	TeacherGradebookResponse getGradebook(UUID offeringId, String teacherUsername);

	void submitGrades(UUID offeringId, SubmitGradesRequest request, String teacherUsername);

	void markAttendance(UUID offeringId, MarkAttendanceRequest request, String teacherUsername);

	StudentPerformanceDetailResponse getStudentPerformanceDetail(UUID offeringId, UUID studentId, String teacherUsername);

}
