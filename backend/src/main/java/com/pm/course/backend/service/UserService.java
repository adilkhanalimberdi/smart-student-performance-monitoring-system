package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.UserResponse;
import com.pm.course.backend.model.entity.User;

import java.util.UUID;

public interface UserService {

	User getByUsername(String username);

	UserResponse getById(UUID id);

	User create(RegisterRequest request);

}
