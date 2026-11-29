package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.AdminStudentFilter;
import com.pm.course.backend.dto.request.AdminUserFilter;
import org.springframework.data.domain.Page;
import com.pm.course.backend.dto.request.AdminAssignAdvisorRequest;
import com.pm.course.backend.dto.request.AdminCreateUserRequest;
import com.pm.course.backend.dto.request.AdminUpdateUserRequest;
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

	/** One page of accounts, searched and filtered in the database, newest first. */
	Page<AdminUserResponse> getUsers(AdminUserFilter filter);

	AdminUserResponse createUser(AdminCreateUserRequest request);

	/** Changes a staff account's full name and email (US3); students cannot be edited here. */
	AdminUserResponse updateUser(UUID userId, AdminUpdateUserRequest request);

	AdminUserResponse toggleUserStatus(UUID userId);

	AdminPasswordResetResponse resetPassword(UUID userId);

	/** One page of students, searched and filtered in the database. */
	Page<AdminStudentResponse> getStudents(AdminStudentFilter filter);

	AdminStudentResponse assignAdvisor(UUID studentId, AdminAssignAdvisorRequest request);

	void requestStudentSync(UUID studentId);

	SduStatusResponse getStudentSdu(UUID studentId);

	AdminRiskConfigResponse getRiskConfig();

	AdminRiskConfigResponse updateRiskConfig(AdminRiskConfigRequest request, String adminUsername);

}
