package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.Intervention;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface InterventionRepository extends JpaRepository<Intervention, UUID> {

	/** A student's interventions; the caller sorts (open first, then newest). */
	Page<Intervention> findByStudentId(UUID studentId, Pageable pageable);

	Page<Intervention> findByAdvisorIdAndStatus(UUID advisorId, Intervention.Status status, Pageable pageable);

	/** Open interventions per student, for the roster's Follow-ups column: rows of (studentId, count). */
	@Query("""
			select i.studentId, count(i) from Intervention i
			where i.studentId in :studentIds and i.status = com.pm.course.backend.model.entity.Intervention.Status.OPEN
			group by i.studentId
			""")
	List<Object[]> countOpenByStudentIdIn(@Param("studentIds") Collection<UUID> studentIds);

}
