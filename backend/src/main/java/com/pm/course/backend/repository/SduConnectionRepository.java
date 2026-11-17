package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface SduConnectionRepository extends JpaRepository<SduConnection, UUID> {

	/**
	 * Connections usable right now: a null {@code expiresAt} means no expiry, not "already expired".
	 */
	@Query("SELECT c FROM SduConnection c WHERE c.status = :status AND (c.expiresAt IS NULL OR c.expiresAt > :now)")
	List<SduConnection> findUsableByStatus(@Param("status") SduConnectionStatus status, @Param("now") Instant now);

	List<SduConnection> findByStatusAndExpiresAtBetween(SduConnectionStatus status, Instant from, Instant to);

	long countByStatus(SduConnectionStatus status);

	long countByStatusAndExpiresAtBetween(SduConnectionStatus status, Instant from, Instant to);

	long countByLastSyncStatus(SyncStatus status);

}
