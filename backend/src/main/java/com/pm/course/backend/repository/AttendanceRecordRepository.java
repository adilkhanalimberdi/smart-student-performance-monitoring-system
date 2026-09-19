package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AttendanceRecord;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, UUID> {

	@EntityGraph(attributePaths = {"session", "enrollment", "markedBy"})
	List<AttendanceRecord> findBySessionId(UUID sessionId);

	@EntityGraph(attributePaths = {"session", "enrollment", "markedBy"})
	List<AttendanceRecord> findByEnrollmentId(UUID enrollmentId);

	@EntityGraph(attributePaths = {"session", "enrollment", "markedBy"})
	List<AttendanceRecord> findByEnrollmentOfferingId(UUID offeringId);

	Optional<AttendanceRecord> findBySessionIdAndEnrollmentId(UUID sessionId, UUID enrollmentId);

}
