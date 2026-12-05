package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiConversation;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiConversationRepository extends JpaRepository<AiConversation, UUID> {

	Page<AiConversation> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId, Pageable pageable);

	/** An advisor's conversations about the students assigned to them now; titles quote the questions asked. */
	@Query("""
			select c from AiConversation c, StudentProfile p
			where c.ownerId = :advisorId and p.userId = c.studentId and p.advisor.id = :advisorId
			order by c.updatedAt desc
			""")
	Page<AiConversation> findByAdvisorAboutAssignedStudents(@Param("advisorId") UUID advisorId, Pageable pageable);

	Page<AiConversation> findByOwnerIdAndStudentIdOrderByUpdatedAtDesc(UUID ownerId, UUID studentId, Pageable pageable);

	Optional<AiConversation> findByIdAndOwnerId(UUID id, UUID ownerId);

	/** Deletes all of a user's conversations in one statement; their messages go with them (ON DELETE CASCADE). */
	@Modifying
	@Query("delete from AiConversation c where c.ownerId = :ownerId")
	int deleteAllByOwnerId(@Param("ownerId") UUID ownerId);

	/** The student's own conversations and their advisors' conversations about them; messages go with them (ON DELETE CASCADE). */
	@Modifying
	@Query("delete from AiConversation c where c.ownerId = :studentId or c.studentId = :studentId")
	void deleteAllAboutStudent(@Param("studentId") UUID studentId);

}
