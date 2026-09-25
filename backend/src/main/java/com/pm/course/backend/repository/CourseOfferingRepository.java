package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.CourseOffering;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CourseOfferingRepository extends JpaRepository<CourseOffering, UUID> {

	@EntityGraph(attributePaths = {"course", "teacher"})
	List<CourseOffering> findByTeacherId(UUID teacherId);

	@EntityGraph(attributePaths = {"course", "teacher"})
	List<CourseOffering> findByTeacherUsername(String teacherUsername);

	@EntityGraph(attributePaths = {"course", "teacher"})
	Optional<CourseOffering> findWithDetailsById(UUID id);

	@EntityGraph(attributePaths = {"course", "teacher"})
	List<CourseOffering> findAllByOrderByCreatedAtDesc();

	boolean existsByCourseIdAndSectionAndTermName(UUID courseId, String section, String termName);

	boolean existsByCourseId(UUID courseId);

}
