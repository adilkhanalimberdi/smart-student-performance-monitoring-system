package com.pm.course.backend.service;

import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;

public interface RefreshTokenService {

	RefreshToken generate(User user);

	RefreshToken validateAndRotate(String refreshToken);

}
