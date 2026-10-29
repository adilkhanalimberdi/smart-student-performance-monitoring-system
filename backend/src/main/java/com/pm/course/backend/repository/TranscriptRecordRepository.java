package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.TranscriptRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface TranscriptRecordRepository extends JpaRepository<TranscriptRecord, UUID> {

	List<TranscriptRecord> findByStudentIdOrderBySemesterAscCourseCodeAsc(UUID studentId);

	boolean existsByStudentId(UUID studentId);

	@Modifying
	@Query("delete from TranscriptRecord e where e.studentId = :studentId")
	void deleteByStudentId(UUID studentId);

}
