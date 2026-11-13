package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AcademicAlert;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface AcademicAlertRepository extends JpaRepository<AcademicAlert, UUID> {

	List<AcademicAlert> findTop20ByUserIdOrderByCreatedAtDesc(UUID userId);

	boolean existsByUserIdAndAlertTypeAndCreatedAtAfter(UUID userId, String alertType, Instant after);

	boolean existsByUserIdAndDedupeKey(UUID userId, String dedupeKey);

}
