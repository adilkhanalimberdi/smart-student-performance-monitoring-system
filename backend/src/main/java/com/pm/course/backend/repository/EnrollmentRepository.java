package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.Enrollment;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EnrollmentRepository extends JpaRepository<Enrollment, UUID> {

	@EntityGraph(attributePaths = {"student", "offering", "offering.course"})
	List<Enrollment> findByOfferingId(UUID offeringId);

	@EntityGraph(attributePaths = {"student", "offering", "offering.course"})
	List<Enrollment> findByStudentId(UUID studentId);

	@EntityGraph(attributePaths = {"student", "offering", "offering.course"})
	Optional<Enrollment> findByOfferingIdAndStudentId(UUID offeringId, UUID studentId);

	long countByOfferingId(UUID offeringId);

}
