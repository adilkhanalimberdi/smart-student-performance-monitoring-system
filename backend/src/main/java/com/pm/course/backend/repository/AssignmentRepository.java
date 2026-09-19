package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.Assignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AssignmentRepository extends JpaRepository<Assignment, UUID> {

	List<Assignment> findByOfferingIdOrderByDueDateAscCreatedAtAsc(UUID offeringId);

}
