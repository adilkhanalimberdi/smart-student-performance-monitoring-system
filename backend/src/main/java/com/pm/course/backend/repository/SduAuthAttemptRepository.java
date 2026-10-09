package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduAuthAttempt;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface SduAuthAttemptRepository extends JpaRepository<SduAuthAttempt, String> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select a from SduAuthAttempt a where a.stateHash = :stateHash")
	Optional<SduAuthAttempt> findForUpdate(String stateHash);

	@Modifying
	@Query("delete from SduAuthAttempt a where a.expiresAt < :before")
	int deleteExpiredBefore(Instant before);

}
