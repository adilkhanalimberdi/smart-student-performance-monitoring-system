package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.StudentGrade;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface StudentGradeRepository extends JpaRepository<StudentGrade, UUID> {

	List<StudentGrade> findByStudentIdOrderByYearDescTermDescLessonAsc(UUID studentId);

	/** Rows of several students at once, for one page of a list. */
	List<StudentGrade> findByStudentIdInOrderByYearDescTermDescLessonAsc(Collection<UUID> studentIds);

	List<StudentGrade> findByStudentIdAndYearAndTermOrderByLessonAsc(UUID studentId, int year, int term);

	@Modifying
	@Query("delete from StudentGrade g where g.studentId = :studentId")
	void deleteByStudentId(UUID studentId);

	@Modifying
	@Query("delete from StudentGrade g where g.studentId = :studentId and g.year = :year and g.term = :term")
	void deleteByStudentIdAndPeriod(UUID studentId, int year, int term);

}
