package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.*;
import com.pm.course.backend.dto.response.*;
import com.pm.course.backend.model.enums.UserRole;

import java.util.List;
import java.util.UUID;

public interface AdminService {

	AdminOverviewStatsResponse getOverviewStats();

	List<AdminUserResponse> getUsers(UserRole role);

	AdminUserResponse createUser(AdminCreateUserRequest request);

	AdminUserResponse toggleUserStatus(UUID userId);

	List<AdminCourseResponse> getCourses();

	AdminCourseResponse createCourse(AdminCreateCourseRequest request);

	void deleteCourse(UUID courseId);

	List<AdminOfferingResponse> getOfferings();

	AdminOfferingResponse createOffering(AdminCreateOfferingRequest request);

	void enrollStudent(UUID offeringId, AdminEnrollStudentRequest request);

	AdminRiskConfigResponse getRiskConfig();

	AdminRiskConfigResponse updateRiskConfig(AdminRiskConfigRequest request, String adminUsername);

}
