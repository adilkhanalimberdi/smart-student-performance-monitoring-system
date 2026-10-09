package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduLoginCode;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface SduLoginCodeRepository extends JpaRepository<SduLoginCode, String> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select c from SduLoginCode c where c.codeHash = :codeHash")
	Optional<SduLoginCode> findForUpdate(String codeHash);

	@Modifying
	@Query("delete from SduLoginCode c where c.expiresAt < :before")
	int deleteExpiredBefore(Instant before);

}
