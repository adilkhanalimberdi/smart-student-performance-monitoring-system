package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.ScheduleEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ScheduleEntryRepository extends JpaRepository<ScheduleEntry, UUID> {

	List<ScheduleEntry> findByStudentIdOrderByCourseCodeAsc(UUID studentId);

	@Modifying
	@Query("delete from ScheduleEntry e where e.studentId = :studentId")
	void deleteByStudentId(UUID studentId);

}
