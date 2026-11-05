package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.StudentProfile;
import com.pm.course.backend.model.enums.RiskLevel;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StudentProfileRepository extends JpaRepository<StudentProfile, UUID> {

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select p from StudentProfile p where p.userId = :userId")
	Optional<StudentProfile> findForRiskUpdateByUserId(UUID userId);

	@EntityGraph(attributePaths = {"user", "advisor"})
	Optional<StudentProfile> findByUserId(UUID userId);

	@EntityGraph(attributePaths = {"user"})
	List<StudentProfile> findByAdvisorIdOrderByCurrentRiskScoreDesc(UUID advisorId);

	@EntityGraph(attributePaths = {"user", "advisor"})
	List<StudentProfile> findAllByOrderByCurrentRiskScoreDesc();

	long countByRiskLevel(RiskLevel riskLevel);

	/** Students whose risk has been computed at least once. */
	@Query("select p.userId from StudentProfile p where p.riskLevel is not null")
	List<UUID> findUserIdsWithRiskLevel();

	long countByAdvisorIsNull();

}
