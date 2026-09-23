package com.pm.course.backend.service;

import com.pm.course.backend.dto.request.LoginRequest;
import com.pm.course.backend.dto.request.RefreshRequest;
import com.pm.course.backend.dto.request.RegisterRequest;
import com.pm.course.backend.dto.response.AuthResponse;

public interface AuthService {

	AuthResponse login(LoginRequest request);

	AuthResponse register(RegisterRequest request);

	AuthResponse refresh(RefreshRequest request);

}
