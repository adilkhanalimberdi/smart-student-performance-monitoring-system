package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.ClassSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ClassSessionRepository extends JpaRepository<ClassSession, UUID> {

	List<ClassSession> findByOfferingIdOrderBySessionDateDesc(UUID offeringId);

	Optional<ClassSession> findByOfferingIdAndSessionDate(UUID offeringId, LocalDate sessionDate);

	long countByOfferingId(UUID offeringId);

}
