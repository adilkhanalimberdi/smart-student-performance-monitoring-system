package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiInsight;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiInsightRepository extends JpaRepository<AiInsight, UUID> {

	Optional<AiInsight> findFirstByStudentIdOrderByGeneratedAtDesc(UUID studentId);

	long countByGeneratedAtGreaterThanEqual(Instant since);

	@Modifying
	@Query("delete from AiInsight i where i.studentId = :studentId")
	void deleteAllByStudentId(@Param("studentId") UUID studentId);

}
