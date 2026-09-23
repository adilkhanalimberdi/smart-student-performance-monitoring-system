package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AssignmentGrade;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AssignmentGradeRepository extends JpaRepository<AssignmentGrade, UUID> {

	@EntityGraph(attributePaths = {"assignment", "enrollment", "gradedBy"})
	List<AssignmentGrade> findByEnrollmentId(UUID enrollmentId);

	@EntityGraph(attributePaths = {"assignment", "enrollment", "gradedBy"})
	List<AssignmentGrade> findByAssignmentId(UUID assignmentId);

	@EntityGraph(attributePaths = {"assignment", "enrollment", "gradedBy"})
	List<AssignmentGrade> findByEnrollmentOfferingId(UUID offeringId);

	Optional<AssignmentGrade> findByAssignmentIdAndEnrollmentId(UUID assignmentId, UUID enrollmentId);

}
