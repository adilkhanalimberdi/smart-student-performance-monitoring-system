package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.StudentAttendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface StudentAttendanceRepository extends JpaRepository<StudentAttendance, UUID> {

	List<StudentAttendance> findByStudentIdOrderByYearDescTermDescLessonAsc(UUID studentId);

	/** Rows of several students at once, for one page of a list. */
	List<StudentAttendance> findByStudentIdInOrderByYearDescTermDescLessonAsc(Collection<UUID> studentIds);

	List<StudentAttendance> findByStudentIdAndYearAndTermOrderByLessonAsc(UUID studentId, int year, int term);

	@Modifying
	@Query("delete from StudentAttendance a where a.studentId = :studentId")
	void deleteByStudentId(UUID studentId);

	@Modifying
	@Query("delete from StudentAttendance a where a.studentId = :studentId and a.year = :year and a.term = :term")
	void deleteByStudentIdAndPeriod(UUID studentId, int year, int term);

}
