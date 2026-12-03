package com.pm.course.backend.repository;

import com.pm.course.backend.model.entity.AiMessage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AiMessageRepository extends JpaRepository<AiMessage, UUID> {

	/** Newest first; the caller reverses a page to show it oldest first. */
	List<AiMessage> findByConversationIdOrderByCreatedAtDesc(UUID conversationId, Pageable pageable);

	Optional<AiMessage> findByConversationIdAndClientMessageId(UUID conversationId, UUID clientMessageId);

	Optional<AiMessage> findByIdAndConversationId(UUID id, UUID conversationId);

	/** Ends every unanswered attempt; returns how many there were. */
	@Modifying
	@Query("update AiMessage m set m.status = com.pm.course.backend.model.entity.AiMessage.Status.FAILED, m.content = '' "
			+ "where m.status = com.pm.course.backend.model.entity.AiMessage.Status.PENDING")
	int failAllPending();

}
