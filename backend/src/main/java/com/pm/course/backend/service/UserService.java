package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.ChangePasswordRequest;
import com.pm.course.backend.dto.response.AuthResponse;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.model.entity.User;

import java.util.UUID;

public interface UserService {

	User getByUsername(String username);

	UserResponse getById(UUID id);

	/**
	 * Changes a staff password and returns fresh tokens; the previous refresh token stops working.
	 */
	AuthResponse changePassword(String username, ChangePasswordRequest request);

}
