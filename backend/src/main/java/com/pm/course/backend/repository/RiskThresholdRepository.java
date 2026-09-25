package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.RiskThreshold;
import org.jspecify.annotations.NonNull;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RiskThresholdRepository extends JpaRepository<RiskThreshold, UUID> {

	@EntityGraph(attributePaths = {"updatedBy"})
	Optional<RiskThreshold> findByMetricKey(String metricKey);

	@EntityGraph(attributePaths = {"updatedBy"})
	@NonNull
	List<RiskThreshold> findAll();

}
