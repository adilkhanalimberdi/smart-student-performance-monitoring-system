package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.RefreshToken;
import com.pm.course.backend.model.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

	void deleteByUser(User user);

	Optional<RefreshToken> findByToken(String token);

	@Modifying
	@Query("delete from RefreshToken t where t.user.id = :userId")
	void deleteAllByUserId(@Param("userId") UUID userId);

}
