package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

	void deleteByUser(User user);

	Optional<RefreshToken> findByToken(String token);

}
