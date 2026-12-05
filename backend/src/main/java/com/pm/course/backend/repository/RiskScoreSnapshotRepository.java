package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.RiskScoreSnapshot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RiskScoreSnapshotRepository extends JpaRepository<RiskScoreSnapshot, UUID> {

	Optional<RiskScoreSnapshot> findFirstByUserIdOrderByComputedAtDesc(UUID userId);

	List<RiskScoreSnapshot> findTop30ByUserIdOrderByComputedAtDesc(UUID userId);

	/** The two newest snapshots of each given student, for the trend arrow of a list page. */
	@Query(value = """
			select * from (
			    select s.*, row_number() over (partition by s.user_id order by s.computed_at desc) as position
			    from risk_score_snapshots s where s.user_id in (:userIds)
			) newest where newest.position <= 2
			""", nativeQuery = true)
	List<RiskScoreSnapshot> findLatestTwoByUserIdIn(@Param("userIds") Collection<UUID> userIds);

	@Modifying
	@Query("delete from RiskScoreSnapshot s where s.userId = :userId")
	void deleteAllByUserId(@Param("userId") UUID userId);

}
