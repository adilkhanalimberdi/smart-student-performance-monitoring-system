package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AcademicAlert;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AcademicAlertRepository extends JpaRepository<AcademicAlert, UUID> {

	List<AcademicAlert> findTop20ByUserIdOrderByCreatedAtDesc(UUID userId);

	Page<AcademicAlert> findByUserId(UUID userId, Pageable pageable);

	Page<AcademicAlert> findByUserIdAndIsRead(UUID userId, boolean isRead, Pageable pageable);

	boolean existsByUserIdAndAlertTypeAndCreatedAtAfter(UUID userId, String alertType, Instant after);

	boolean existsByUserIdAndDedupeKey(UUID userId, String dedupeKey);

	long countByUserIdAndIsReadFalse(UUID userId);

	Optional<AcademicAlert> findByIdAndUserId(UUID id, UUID userId);

	@Modifying
	@Query("update AcademicAlert a set a.isRead = true where a.userId = :userId and a.isRead = false")
	int markAllRead(UUID userId);

	/** The alerts the student received and those their advisors received about them. */
	@Modifying
	@Query("delete from AcademicAlert a where a.userId = :studentId or a.relatedStudentId = :studentId")
	void deleteAllAboutStudent(@Param("studentId") UUID studentId);

}
