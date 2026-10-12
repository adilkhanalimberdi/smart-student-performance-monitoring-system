package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.RiskScoreSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RiskScoreSnapshotRepository extends JpaRepository<RiskScoreSnapshot, UUID> {

	Optional<RiskScoreSnapshot> findFirstByUserIdOrderByComputedAtDesc(UUID userId);

	List<RiskScoreSnapshot> findTop30ByUserIdOrderByComputedAtDesc(UUID userId);

}
