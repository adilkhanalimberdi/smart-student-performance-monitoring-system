package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.Intervention;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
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

	/**
	 * Open interventions of the students assigned to the advisor now, whoever wrote them: a student's new advisor
	 * takes them over, the previous one no longer sees them (and could not resolve them).
	 */
	@Query("""
			select i from Intervention i, StudentProfile p
			where p.userId = i.studentId and p.advisor.id = :advisorId
			and i.status = com.pm.course.backend.model.entity.Intervention.Status.OPEN
			order by i.createdAt asc, i.id asc
			""")
	Page<Intervention> findOpenOfAssignedStudents(@Param("advisorId") UUID advisorId, Pageable pageable);

	/** Open interventions per student, for the roster's Follow-ups column: rows of (studentId, count). */
	@Query("""
			select i.studentId, count(i) from Intervention i
			where i.studentId in :studentIds and i.status = com.pm.course.backend.model.entity.Intervention.Status.OPEN
			group by i.studentId
			""")
	List<Object[]> countOpenByStudentIdIn(@Param("studentIds") Collection<UUID> studentIds);

	@Modifying
	@Query("delete from Intervention i where i.studentId = :studentId")
	void deleteAllByStudentId(@Param("studentId") UUID studentId);

}
