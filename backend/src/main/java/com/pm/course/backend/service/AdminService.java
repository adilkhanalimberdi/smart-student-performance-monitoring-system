package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminRiskConfigRequest;
import com.pm.course.backend.dto.response.AdminOverviewStatsResponse;
import com.pm.course.backend.dto.response.AdminPasswordResetResponse;
import com.pm.course.backend.dto.response.AdminRiskConfigResponse;
import com.pm.course.backend.dto.response.AdminStudentResponse;
import com.pm.course.backend.dto.response.AdminUserResponse;
import com.pm.course.backend.dto.response.SduStatusResponse;
import com.pm.course.backend.model.enums.UserRole;

import java.util.List;
import java.util.UUID;

public interface AdminService {

	AdminOverviewStatsResponse getOverviewStats();

	List<AdminUserResponse> getUsers(UserRole role);

	AdminUserResponse createUser(AdminCreateUserRequest request);

	AdminUserResponse toggleUserStatus(UUID userId);

	AdminPasswordResetResponse resetPassword(UUID userId);

	List<AdminStudentResponse> getStudents();

	AdminStudentResponse assignAdvisor(UUID studentId, AdminAssignAdvisorRequest request);

	void requestStudentSync(UUID studentId);

	SduStatusResponse getStudentSdu(UUID studentId);

	AdminRiskConfigResponse getRiskConfig();

	AdminRiskConfigResponse updateRiskConfig(AdminRiskConfigRequest request, String adminUsername);

}
