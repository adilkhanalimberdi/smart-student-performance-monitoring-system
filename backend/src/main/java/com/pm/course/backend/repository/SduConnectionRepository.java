package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.SduConnection;
import com.pm.course.backend.model.enums.SduConnectionStatus;
import com.pm.course.backend.model.enums.SyncStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface SduConnectionRepository extends JpaRepository<SduConnection, UUID> {

	List<SduConnection> findByStatusAndExpiresAtAfter(SduConnectionStatus status, Instant now);

	List<SduConnection> findByStatusAndExpiresAtBetween(SduConnectionStatus status, Instant from, Instant to);

	long countByStatus(SduConnectionStatus status);

	long countByLastSyncStatus(SyncStatus status);

}
