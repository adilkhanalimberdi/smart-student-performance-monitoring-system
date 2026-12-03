package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiInsight;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.time.Instant;
import java.util.UUID;

@Repository
public interface AiInsightRepository extends JpaRepository<AiInsight, UUID> {

	Optional<AiInsight> findFirstByStudentIdOrderByGeneratedAtDesc(UUID studentId);

	long countByGeneratedAtGreaterThanEqual(Instant since);

}
