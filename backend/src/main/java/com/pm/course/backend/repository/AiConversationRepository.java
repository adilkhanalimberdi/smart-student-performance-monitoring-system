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

	Page<AiConversation> findByOwnerIdAndStudentIdOrderByUpdatedAtDesc(UUID ownerId, UUID studentId, Pageable pageable);

	Optional<AiConversation> findByIdAndOwnerId(UUID id, UUID ownerId);

	/** Deletes all of a user's conversations in one statement; their messages go with them (ON DELETE CASCADE). */
	@Modifying
	@Query("delete from AiConversation c where c.ownerId = :ownerId")
	int deleteAllByOwnerId(@Param("ownerId") UUID ownerId);

}
